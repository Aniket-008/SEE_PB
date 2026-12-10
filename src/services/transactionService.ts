import { addMonths, format, parseISO } from 'date-fns';
import type { DbTransaction } from '../types/database';
import type { Transaction, TransactionType } from '../types/finance';
import { getSupabaseClient } from '../utils/supabase';
import {
  appTransactionToDbInsert,
  appTransactionToDbUpdate,
  CategoryLookup,
  dbTransactionToApp,
  normalizeSourceToDb,
} from '../utils/supabaseMappers';

const BATCH_CHUNK_SIZE = 200;

async function requireAuthenticatedUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.user?.id) {
    throw new Error('You must be signed in to access transactions.');
  }
  return session.user.id;
}

export interface TransactionSearchFilters {
  query?: string;
  type?: 'all' | TransactionType;
  categoryId?: string | null;
  uncategorizedOnly?: boolean;
  dateFrom?: string;
  dateTo?: string;
}

/**
 * Fetches all transactions belonging to the authenticated user (enforced by RLS).
 */
export async function fetchTransactions(
  lookup: CategoryLookup
): Promise<Transaction[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load transactions: ${error.message}`);
  }

  return ((data ?? []) as DbTransaction[]).map((row) =>
    dbTransactionToApp(row, lookup)
  );
}

/**
 * Fetches transactions for a specific YYYY-MM month.
 */
export async function fetchTransactionsByMonth(
  monthKey: string,
  lookup: CategoryLookup
): Promise<Transaction[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const monthStart = `${monthKey.slice(0, 7)}-01`;
  const nextMonthStart = format(addMonths(parseISO(monthStart), 1), 'yyyy-MM-dd');

  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .gte('transaction_date', monthStart)
    .lt('transaction_date', nextMonthStart)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load monthly transactions: ${error.message}`);
  }

  return ((data ?? []) as DbTransaction[]).map((row) =>
    dbTransactionToApp(row, lookup)
  );
}

/**
 * Queries and filters transactions on the server with RLS enforcement.
 */
export async function searchTransactions(
  filters: TransactionSearchFilters,
  lookup: CategoryLookup
): Promise<Transaction[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  let query = supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId);

  if (filters.type && filters.type !== 'all') {
    query = query.eq('transaction_type', filters.type);
  }
  if (filters.uncategorizedOnly) {
    query = query.is('category_id', null);
  } else if (filters.categoryId) {
    query = query.eq('category_id', filters.categoryId);
  }
  if (filters.dateFrom) {
    query = query.gte('transaction_date', filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte('transaction_date', filters.dateTo);
  }
  if (filters.query && filters.query.trim()) {
    const escaped = filters.query.trim().replace(/[%_,()]/g, '');
    if (escaped) {
      query = query.or(
        `merchant.ilike.%${escaped}%,description.ilike.%${escaped}%`
      );
    }
  }

  const { data, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to search transactions: ${error.message}`);
  }

  return ((data ?? []) as DbTransaction[]).map((row) =>
    dbTransactionToApp(row, lookup)
  );
}

/**
 * Inserts a single transaction and returns the persisted record with database-generated UUID.
 */
export async function addTransaction(
  txInput: Omit<Transaction, 'id' | 'createdAt'>,
  lookup: CategoryLookup,
  externalReference?: string | null
): Promise<Transaction> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const payload = appTransactionToDbInsert(
    txInput,
    userId,
    lookup,
    externalReference
  );

  const { data, error } = await supabase
    .from('transactions')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to add transaction: ${error.message}`);
  }

  return dbTransactionToApp(data as DbTransaction, lookup);
}

export type BatchTransactionInput = Omit<Transaction, 'id' | 'createdAt'> & {
  externalReference?: string | null;
};

/**
 * Batch inserts transactions in chunks and returns all persisted records with database UUIDs.
 */
export async function addTransactionsBatch(
  txInputs: BatchTransactionInput[],
  lookup: CategoryLookup,
  sharedExternalReference?: string | null
): Promise<Transaction[]> {
  if (txInputs.length === 0) return [];

  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const payloads = txInputs.map((tx) =>
    appTransactionToDbInsert(
      tx,
      userId,
      lookup,
      tx.externalReference !== undefined
        ? tx.externalReference
        : sharedExternalReference
    )
  );

  const insertedRows: DbTransaction[] = [];

  for (let i = 0; i < payloads.length; i += BATCH_CHUNK_SIZE) {
    const chunk = payloads.slice(i, i + BATCH_CHUNK_SIZE);
    const { data, error } = await supabase
      .from('transactions')
      .insert(chunk)
      .select('*');

    if (error) {
      throw new Error(`Failed to import transactions: ${error.message}`);
    }

    if (data) {
      insertedRows.push(...(data as DbTransaction[]));
    }
  }

  return insertedRows.map((row) => dbTransactionToApp(row, lookup));
}

/**
 * Queries existing external_reference values for the authenticated user to support idempotent imports/migrations.
 */
export async function fetchExistingExternalReferences(
  references: string[]
): Promise<Set<string>> {
  if (references.length === 0) return new Set();

  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();
  const found = new Set<string>();

  for (let i = 0; i < references.length; i += BATCH_CHUNK_SIZE) {
    const chunk = references.slice(i, i + BATCH_CHUNK_SIZE);
    const { data, error } = await supabase
      .from('transactions')
      .select('external_reference')
      .eq('user_id', userId)
      .in('external_reference', chunk);

    if (error) {
      throw new Error(
        `Failed to check existing transaction references: ${error.message}`
      );
    }

    for (const row of data ?? []) {
      if (typeof row.external_reference === 'string') {
        found.add(row.external_reference);
      }
    }
  }

  return found;
}

/**
 * Updates an existing transaction by UUID and returns the updated record.
 */
export async function updateTransaction(
  id: string,
  updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>,
  currentType: TransactionType,
  lookup: CategoryLookup
): Promise<Transaction> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const payload = appTransactionToDbUpdate(updates, currentType, lookup);

  const { data, error } = await supabase
    .from('transactions')
    .update(payload)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to update transaction: ${error.message}`);
  }

  return dbTransactionToApp(data as DbTransaction, lookup);
}

/**
 * Deletes a single transaction by UUID.
 */
export async function deleteTransaction(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to delete transaction: ${error.message}`);
  }
}

/**
 * Deletes transactions belonging to a specific source (e.g., 'demo') for the authenticated user.
 */
export async function deleteTransactionsBySource(
  source: Transaction['source']
): Promise<void> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId)
    .eq('source', normalizeSourceToDb(source));

  if (error) {
    throw new Error(`Failed to clear ${source} transactions: ${error.message}`);
  }
}

/**
 * Deletes all transactions for the authenticated user.
 */
export async function deleteAllTransactions(): Promise<void> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to clear transactions: ${error.message}`);
  }
}
