import type { DbBudget } from '../types/database';
import type { Budget } from '../types/finance';
import { getSupabaseClient } from '../utils/supabase';
import {
  appBudgetToDbUpsert,
  CategoryLookup,
  dbBudgetToApp,
  isValidUuid,
  monthKeyToMonthStart,
} from '../utils/supabaseMappers';

async function requireAuthenticatedUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.user?.id) {
    throw new Error('You must be signed in to manage budgets.');
  }
  return session.user.id;
}

/**
 * Fetches all budgets (overall and category-specific) for the authenticated user.
 */
export async function fetchBudgets(lookup: CategoryLookup): Promise<Budget[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', userId)
    .order('month_start', { ascending: false });

  if (error) {
    throw new Error(`Failed to load budgets: ${error.message}`);
  }

  return ((data ?? []) as DbBudget[])
    .map((row) => dbBudgetToApp(row, lookup))
    .filter((b): b is Budget => b !== null);
}

/**
 * Creates a new overall or category-specific budget.
 */
export async function createBudget(
  input: {
    category: Budget['category'];
    monthlyLimit: number;
    month: string;
  },
  lookup: CategoryLookup
): Promise<Budget> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const payload = appBudgetToDbUpsert(input, userId, lookup);
  delete payload.id;

  const { data, error } = await supabase
    .from('budgets')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to create budget: ${error.message}`);
  }

  const mapped = dbBudgetToApp(data as DbBudget, lookup);
  if (!mapped) {
    throw new Error('Created budget could not be mapped to a valid category.');
  }
  return mapped;
}

/**
 * Updates an existing budget by UUID.
 */
export async function updateBudget(
  id: string,
  monthlyLimit: number
): Promise<DbBudget> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();
  const roundedLimit = Math.round(monthlyLimit * 100) / 100;

  if (!Number.isFinite(roundedLimit) || roundedLimit <= 0) {
    throw new Error('Monthly budget limit must be greater than zero.');
  }

  const { data, error } = await supabase
    .from('budgets')
    .update({ monthly_limit: roundedLimit })
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to update budget: ${error.message}`);
  }

  return data as DbBudget;
}

/**
 * Creates or updates a budget for (user_id, month_start, category_id / is_overall).
 */
export async function upsertBudget(
  input: {
    id?: string;
    category: Budget['category'];
    monthlyLimit: number;
    month: string;
  },
  lookup: CategoryLookup
): Promise<Budget> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  if (isValidUuid(input.id)) {
    const updatedRow = await updateBudget(input.id!, input.monthlyLimit);
    const mapped = dbBudgetToApp(updatedRow, lookup);
    if (!mapped) {
      throw new Error('Updated budget could not be mapped.');
    }
    return mapped;
  }

  const payload = appBudgetToDbUpsert(input, userId, lookup);

  let existingQuery = supabase
    .from('budgets')
    .select('id')
    .eq('user_id', userId)
    .eq('month_start', payload.month_start);

  if (payload.is_overall) {
    existingQuery = existingQuery.is('category_id', null);
  } else {
    existingQuery = existingQuery.eq('category_id', payload.category_id!);
  }

  const { data: existingRow, error: lookupError } =
    await existingQuery.maybeSingle();

  if (lookupError) {
    throw new Error(`Failed to check existing budget: ${lookupError.message}`);
  }

  if (existingRow && typeof existingRow.id === 'string') {
    const updatedRow = await updateBudget(existingRow.id, input.monthlyLimit);
    const mapped = dbBudgetToApp(updatedRow, lookup);
    if (!mapped) {
      throw new Error('Updated budget could not be mapped.');
    }
    return mapped;
  }

  return createBudget(input, lookup);
}

/**
 * Deletes a budget by UUID.
 */
export async function deleteBudget(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to delete budget: ${error.message}`);
  }
}

/**
 * Deletes all budgets for the authenticated user.
 */
export async function deleteAllBudgets(): Promise<void> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to clear budgets: ${error.message}`);
  }
}

/**
 * Copies non-conflicting budgets from fromMonth to toMonth in PostgreSQL.
 */
export async function copyBudgetsFromPreviousMonth(
  fromMonth: string,
  toMonth: string,
  lookup: CategoryLookup
): Promise<Budget[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const fromMonthStart = monthKeyToMonthStart(fromMonth);
  const toMonthStart = monthKeyToMonthStart(toMonth);

  const [{ data: sourceRows, error: srcErr }, { data: targetRows, error: tgtErr }] =
    await Promise.all([
      supabase
        .from('budgets')
        .select('*')
        .eq('user_id', userId)
        .eq('month_start', fromMonthStart),
      supabase
        .from('budgets')
        .select('category_id, is_overall')
        .eq('user_id', userId)
        .eq('month_start', toMonthStart),
    ]);

  if (srcErr) {
    throw new Error(`Failed to read source budgets: ${srcErr.message}`);
  }
  if (tgtErr) {
    throw new Error(`Failed to read target month budgets: ${tgtErr.message}`);
  }

  const sourceBudgets = (sourceRows ?? []) as DbBudget[];
  if (sourceBudgets.length === 0) return [];

  const existingTargets = targetRows ?? [];
  const hasOverall = existingTargets.some(
    (r) => r.is_overall === true || r.category_id === null
  );
  const existingCatIds = new Set(
    existingTargets
      .map((r) => r.category_id)
      .filter((id): id is string => typeof id === 'string')
  );

  const inserts = sourceBudgets
    .filter((item) => {
      if (item.is_overall || item.category_id === null) {
        return !hasOverall;
      }
      return !existingCatIds.has(item.category_id);
    })
    .map((item) => ({
      user_id: userId,
      category_id: item.category_id,
      is_overall: item.is_overall || item.category_id === null,
      monthly_limit: Number(item.monthly_limit),
      month_start: toMonthStart,
    }));

  if (inserts.length === 0) return [];

  const { data: created, error: insertErr } = await supabase
    .from('budgets')
    .insert(inserts)
    .select('*');

  if (insertErr) {
    throw new Error(`Failed to copy budgets: ${insertErr.message}`);
  }

  return ((created ?? []) as DbBudget[])
    .map((row) => dbBudgetToApp(row, lookup))
    .filter((b): b is Budget => b !== null);
}
