-- Migration 2: Support Overall Monthly Budgets (category_id IS NULL),
-- budget integrity constraints/indexes, and verified Row Level Security (RLS)
-- across profiles, categories, transactions, budgets, merchant_rules, and import_batches.
--
-- Safe & additive:
--   - Does NOT drop tables or delete existing transactions/budgets.
--   - Atomically replaces RLS policies inside a transaction block.

BEGIN;

-- ============================================================================
-- 1. OVERALL BUDGET SUPPORT ON public.budgets
-- ============================================================================

-- Allow NULL category_id so Overall budgets can be stored without a category
ALTER TABLE public.budgets
  ALTER COLUMN category_id DROP NOT NULL;

-- Explicit discriminator so NULL category_id is permitted ONLY for Overall budgets
ALTER TABLE public.budgets
  ADD COLUMN IF NOT EXISTS is_overall boolean NOT NULL DEFAULT false;

-- Backfill safety for any pre-existing rows (existing rows with NULL category_id become Overall)
UPDATE public.budgets
SET is_overall = true
WHERE category_id IS NULL AND is_overall = false;

-- Enforce positive monthly_limit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'budgets_monthly_limit_positive'
      AND conrelid = 'public.budgets'::regclass
  ) THEN
    ALTER TABLE public.budgets
      ADD CONSTRAINT budgets_monthly_limit_positive
      CHECK (monthly_limit > 0);
  END IF;
END $$;

-- Enforce month_start is always the 1st day of the month (YYYY-MM-01)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'budgets_month_start_first_of_month'
      AND conrelid = 'public.budgets'::regclass
  ) THEN
    ALTER TABLE public.budgets
      ADD CONSTRAINT budgets_month_start_first_of_month
      CHECK (month_start = date_trunc('month', month_start)::date);
  END IF;
END $$;

-- Enforce strict correspondence: Overall <-> category_id IS NULL
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'budgets_overall_category_consistency'
      AND conrelid = 'public.budgets'::regclass
  ) THEN
    ALTER TABLE public.budgets
      ADD CONSTRAINT budgets_overall_category_consistency
      CHECK (
        (is_overall = true AND category_id IS NULL)
        OR (is_overall = false AND category_id IS NOT NULL)
      );
  END IF;
END $$;

-- Separate unique indexes for category budgets vs overall budgets
CREATE UNIQUE INDEX IF NOT EXISTS budgets_unique_category_month_idx
  ON public.budgets (user_id, category_id, month_start)
  WHERE category_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS budgets_unique_overall_month_idx
  ON public.budgets (user_id, month_start)
  WHERE category_id IS NULL;

-- Trigger validation to prevent invalid category budgets (e.g., income categories or other users' categories)
CREATE OR REPLACE FUNCTION public.validate_budget_record()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cat_user_id uuid;
  v_cat_is_system boolean;
  v_cat_type text;
BEGIN
  IF NEW.month_start IS NOT NULL THEN
    NEW.month_start := date_trunc('month', NEW.month_start)::date;
  END IF;

  IF NEW.is_overall = true THEN
    IF NEW.category_id IS NOT NULL THEN
      RAISE EXCEPTION 'Overall budgets must have category_id = NULL';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.category_id IS NULL THEN
    RAISE EXCEPTION 'Category budgets require a valid expense category_id';
  END IF;

  SELECT c.user_id, c.is_system, c.category_type::text
  INTO v_cat_user_id, v_cat_is_system, v_cat_type
  FROM public.categories c
  WHERE c.id = NEW.category_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced category_id % does not exist', NEW.category_id;
  END IF;

  IF NOT (v_cat_is_system = true OR v_cat_user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Cannot assign another user''s private category to a budget';
  END IF;

  IF v_cat_type <> 'expense' THEN
    RAISE EXCEPTION 'Budgets can only be assigned to expense categories (got %)', v_cat_type;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_budget_record ON public.budgets;
CREATE TRIGGER trg_validate_budget_record
  BEFORE INSERT OR UPDATE ON public.budgets
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_budget_record();

-- ============================================================================
-- 2. ROW LEVEL SECURITY (RLS) HARDENING ACROSS ALL 6 TABLES
-- ============================================================================

-- Helper block safely drops existing policies per table before creating canonical ones
DO $$
DECLARE
  pol record;
  target_table text;
BEGIN
  FOR target_table IN
    SELECT unnest(ARRAY[
      'profiles',
      'categories',
      'transactions',
      'budgets',
      'merchant_rules',
      'import_batches'
    ])
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target_table);
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = target_table
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, target_table);
    END LOOP;
  END LOOP;
END $$;

-- 2a. profiles: Users can access and update only their own profile
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY profiles_insert_own
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2b. categories: Users can read shared system categories & own categories; modify only own non-system categories
CREATE POLICY categories_select_system_or_own
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (
    is_system = true
    OR user_id = auth.uid()
  );

CREATE POLICY categories_insert_own
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (
    is_system = false
    AND user_id = auth.uid()
  );

CREATE POLICY categories_update_own
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (
    is_system = false
    AND user_id = auth.uid()
  )
  WITH CHECK (
    is_system = false
    AND user_id = auth.uid()
  );

CREATE POLICY categories_delete_own
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (
    is_system = false
    AND user_id = auth.uid()
  );

-- 2c. transactions: Users can access & manage only their own transactions (and valid visible categories or NULL)
CREATE POLICY transactions_select_own
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY transactions_insert_own
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.is_system = true OR c.user_id = auth.uid())
      )
    )
  );

CREATE POLICY transactions_update_own
  ON public.transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      category_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id
          AND (c.is_system = true OR c.user_id = auth.uid())
      )
    )
  );

CREATE POLICY transactions_delete_own
  ON public.transactions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 2d. budgets: Users can manage only their own budgets; NULL category_id allowed ONLY when is_overall = true
CREATE POLICY budgets_select_own
  ON public.budgets
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY budgets_insert_own
  ON public.budgets
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      (is_overall = true AND category_id IS NULL)
      OR (
        is_overall = false
        AND category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.categories c
          WHERE c.id = category_id
            AND (c.is_system = true OR c.user_id = auth.uid())
            AND c.category_type::text = 'expense'
        )
      )
    )
  );

CREATE POLICY budgets_update_own
  ON public.budgets
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      (is_overall = true AND category_id IS NULL)
      OR (
        is_overall = false
        AND category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.categories c
          WHERE c.id = category_id
            AND (c.is_system = true OR c.user_id = auth.uid())
            AND c.category_type::text = 'expense'
        )
      )
    )
  );

CREATE POLICY budgets_delete_own
  ON public.budgets
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 2e. merchant_rules: Users can manage only their own merchant rules
CREATE POLICY merchant_rules_select_own
  ON public.merchant_rules
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY merchant_rules_insert_own
  ON public.merchant_rules
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id
        AND (c.is_system = true OR c.user_id = auth.uid())
    )
  );

CREATE POLICY merchant_rules_update_own
  ON public.merchant_rules
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id
        AND (c.is_system = true OR c.user_id = auth.uid())
    )
  );

CREATE POLICY merchant_rules_delete_own
  ON public.merchant_rules
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 2f. import_batches: Users can manage only their own import batches
CREATE POLICY import_batches_select_own
  ON public.import_batches
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY import_batches_insert_own
  ON public.import_batches
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY import_batches_update_own
  ON public.import_batches
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY import_batches_delete_own
  ON public.import_batches
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

COMMIT;
