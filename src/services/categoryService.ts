import type { DbCategory } from '../types/database';
import type { TransactionCategory, TransactionType } from '../types/finance';
import { getSupabaseClient } from '../utils/supabase';
import {
  buildCategoryLookup,
  CategoryLookup,
  resolveCategoryIdForName,
} from '../utils/supabaseMappers';

export type { CategoryLookup };

/**
 * Fetches all shared system categories and the authenticated user's custom categories.
 */
export async function fetchCategories(): Promise<DbCategory[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('is_system', { ascending: false })
    .order('name', { ascending: true });

  if (error) {
    throw new Error(`Failed to load categories: ${error.message}`);
  }

  return (data ?? []) as DbCategory[];
}

export function createCategoryLookup(categories: DbCategory[]): CategoryLookup {
  return buildCategoryLookup(categories);
}

/**
 * Resolves a transaction category name to a database category UUID, or null for Uncategorized.
 */
export function resolveTransactionCategoryId(
  category: TransactionCategory,
  type: TransactionType,
  lookup: CategoryLookup
): string | null {
  return resolveCategoryIdForName(category, type, lookup);
}

/**
 * Resolves an expense category name for budgets, returning null for Overall.
 */
export function resolveBudgetCategoryId(
  category: TransactionCategory | 'Overall',
  lookup: CategoryLookup
): string | null {
  if (category === 'Overall') return null;
  const resolved = resolveCategoryIdForName(category, 'expense', lookup);
  if (!resolved) {
    throw new Error(`Expense category "${category}" not found in database.`);
  }
  return resolved;
}
