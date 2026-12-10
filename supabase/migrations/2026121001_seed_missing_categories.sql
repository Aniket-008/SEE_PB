-- Migration 1: Seed missing SpendSense expense and income categories idempotently.
-- Safe & additive:
--   - Does NOT drop tables, delete rows, or rename existing categories ('Other', 'Income').
--   - Inserts missing system categories only when not already present (case-insensitive).
--   - 'Uncategorized' is intentionally NOT seeded because transactions use category_id = NULL.

BEGIN;

-- Expense Categories
INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Food & Dining', 'expense', '#FFA32A', 'utensils', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Food & Dining') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Shopping', 'expense', '#3195F2', 'shopping-bag', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Shopping') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Transportation', 'expense', '#8959D8', 'car', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Transportation') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Bills & Utilities', 'expense', '#35B89A', 'zap', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Bills & Utilities') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Entertainment', 'expense', '#FFC343', 'film', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Entertainment') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Others', 'expense', '#B6C1CA', 'receipt', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Others') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Education', 'expense', '#3195F2', 'graduation-cap', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Education') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Healthcare', 'expense', '#F04450', 'heart-pulse', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Healthcare') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Travel', 'expense', '#13A984', 'plane', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Travel') AND category_type::text = 'expense'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Groceries', 'expense', '#35B89A', 'shopping-basket', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Groceries') AND category_type::text = 'expense'
);

-- Income Categories
INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Salary & Stipend', 'income', '#049B70', 'briefcase', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Salary & Stipend') AND category_type::text = 'income'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Freelance & Allowance', 'income', '#079B78', 'sparkles', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Freelance & Allowance') AND category_type::text = 'income'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Cashback & Refunds', 'income', '#13A984', 'refresh-cw', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Cashback & Refunds') AND category_type::text = 'income'
);

INSERT INTO public.categories (user_id, name, category_type, colour, icon, is_system)
SELECT NULL, 'Other Income', 'income', '#3195F2', 'wallet', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.categories
  WHERE is_system = true AND user_id IS NULL
    AND lower(name) = lower('Other Income') AND category_type::text = 'income'
);

COMMIT;
