import type { DbImportBatch } from '../types/database';
import type { Transaction } from '../types/finance';
import { getSupabaseClient } from '../utils/supabase';
import {
  buildImportBatchInsert,
  CategoryLookup,
} from '../utils/supabaseMappers';
import { addTransactionsBatch } from './transactionService';

async function requireAuthenticatedUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.user?.id) {
    throw new Error('You must be signed in to import transactions.');
  }
  return session.user.id;
}

export interface BatchImportRequest {
  source: 'CSV' | 'SMS';
  filename: string | null;
  rowsDetected: number;
  rowsSkipped: number;
  transactions: Array<Omit<Transaction, 'id' | 'createdAt'>>;
  lookup: CategoryLookup;
}

export interface BatchImportResult {
  batch: DbImportBatch;
  transactions: Transaction[];
}

/**
 * Records an import_batches entry and batch-inserts transactions with database UUIDs.
 */
export async function importTransactionsBatch(
  request: BatchImportRequest
): Promise<BatchImportResult> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const batchPayload = buildImportBatchInsert({
    userId,
    source: request.source,
    filename: request.filename,
    rowsDetected: request.rowsDetected,
    rowsImported: request.transactions.length,
    rowsSkipped: request.rowsSkipped,
    status: 'processing',
  });

  const { data: createdBatch, error: batchError } = await supabase
    .from('import_batches')
    .insert(batchPayload)
    .select('*')
    .single();

  if (batchError) {
    throw new Error(`Failed to create import batch: ${batchError.message}`);
  }

  const batch = createdBatch as DbImportBatch;

  try {
    const persistedTransactions = await addTransactionsBatch(
      request.transactions,
      request.lookup,
      `batch:${batch.id}`
    );

    const { data: finalizedBatch, error: updateErr } = await supabase
      .from('import_batches')
      .update({
        status: 'completed',
        rows_imported: persistedTransactions.length,
      })
      .eq('id', batch.id)
      .eq('user_id', userId)
      .select('*')
      .single();

    return {
      batch: updateErr ? { ...batch, status: 'completed' } : (finalizedBatch as DbImportBatch),
      transactions: persistedTransactions,
    };
  } catch (err) {
    await supabase
      .from('import_batches')
      .update({ status: 'failed', rows_imported: 0 })
      .eq('id', batch.id)
      .eq('user_id', userId);
    throw err;
  }
}

/**
 * Fetches recent import batches for the authenticated user.
 */
export async function fetchImportBatches(): Promise<DbImportBatch[]> {
  const supabase = getSupabaseClient();
  const userId = await requireAuthenticatedUserId();

  const { data, error } = await supabase
    .from('import_batches')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load import history: ${error.message}`);
  }

  return (data ?? []) as DbImportBatch[];
}
