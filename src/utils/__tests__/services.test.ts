import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbCategory } from '../../types/database';
import { createCategoryLookup, resolveBudgetCategoryId, resolveTransactionCategoryId } from '../../services/categoryService';
import {
  addTransaction,
  addTransactionsBatch,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from '../../services/transactionService';
import { copyBudgetsFromPreviousMonth, upsertBudget } from '../../services/budgetService';
import { updateCurrentProfile } from '../../services/profileService';
import { importTransactionsBatch } from '../../services/importService';

const mockFrom = vi.fn();
const mockGetSession = vi.fn();
const mockUpdateUser = vi.fn();

vi.mock('../../utils/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: mockGetSession,
      updateUser: mockUpdateUser,
    },
    from: mockFrom,
  }),
}));

const USER_ID = '22222222-2222-4222-8222-222222222222';
const FOOD_CAT_ID = '11111111-1111-4111-8111-111111111101';
const TX_UUID = '33333333-3333-4333-8333-333333333333';
const BDG_UUID = '44444444-4444-4444-8444-444444444444';
const BATCH_UUID = '55555555-5555-4555-8555-555555555555';

const CATEGORIES: DbCategory[] = [
  {
    id: FOOD_CAT_ID,
    user_id: null,
    name: 'Food & Dining',
    category_type: 'expense',
    colour: '#FFA32A',
    icon: 'utensils',
    is_system: true,
  },
];

describe('Supabase Services Layer', () => {
  const lookup = createCategoryLookup(CATEGORIES);

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: USER_ID, email: 'test@example.com' } } },
      error: null,
    });
  });

  it('resolves category UUIDs for transactions and budgets safely', () => {
    expect(resolveTransactionCategoryId('Food & Dining', 'expense', lookup)).toBe(
      FOOD_CAT_ID
    );
    expect(resolveTransactionCategoryId('Uncategorized', 'expense', lookup)).toBeNull();
    expect(resolveBudgetCategoryId('Overall', lookup)).toBeNull();
    expect(resolveBudgetCategoryId('Food & Dining', lookup)).toBe(FOOD_CAT_ID);
  });

  it('adds, fetches, updates, and deletes transactions using DB UUIDs and RLS user_id', async () => {
    const dbRow = {
      id: TX_UUID,
      user_id: USER_ID,
      merchant: 'Swiggy',
      amount: 350,
      transaction_type: 'expense',
      category_id: FOOD_CAT_ID,
      payment_method: 'UPI',
      transaction_date: '2026-12-10',
      description: 'Lunch',
      source: 'manual',
      categorization_method: 'automatic',
      external_reference: null,
      created_at: '2026-12-10T10:00:00Z',
      updated_at: '2026-12-10T10:00:00Z',
    };

    // Add transaction
    const singleInsert = vi.fn().mockResolvedValue({ data: dbRow, error: null });
    const selectInsert = vi.fn().mockReturnValue({ single: singleInsert });
    const insertFn = vi.fn().mockReturnValue({ select: selectInsert });
    mockFrom.mockReturnValueOnce({ insert: insertFn });

    const created = await addTransaction(
      {
        title: 'Swiggy',
        amount: 350,
        date: '2026-12-10',
        type: 'expense',
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        description: 'Lunch',
        source: 'manual',
        categorizationMethod: 'automatic',
      },
      lookup
    );

    expect(created.id).toBe(TX_UUID);
    expect(insertFn).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: USER_ID,
        merchant: 'Swiggy',
        category_id: FOOD_CAT_ID,
      })
    );

    // Fetch transactions
    const order2 = vi.fn().mockResolvedValue({ data: [dbRow], error: null });
    const order1 = vi.fn().mockReturnValue({ order: order2 });
    const eqFetch = vi.fn().mockReturnValue({ order: order1 });
    const selectFetch = vi.fn().mockReturnValue({ eq: eqFetch });
    mockFrom.mockReturnValueOnce({ select: selectFetch });

    const fetched = await fetchTransactions(lookup);
    expect(fetched).toHaveLength(1);
    expect(fetched[0].id).toBe(TX_UUID);

    // Update transaction
    const updatedRow = { ...dbRow, merchant: 'Zomato', amount: 420 };
    const singleUpdate = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
    const selectUpdate = vi.fn().mockReturnValue({ single: singleUpdate });
    const eqUpdateUser = vi.fn().mockReturnValue({ select: selectUpdate });
    const eqUpdateId = vi.fn().mockReturnValue({ eq: eqUpdateUser });
    const updateFn = vi.fn().mockReturnValue({ eq: eqUpdateId });
    mockFrom.mockReturnValueOnce({ update: updateFn });

    const updated = await updateTransaction(
      TX_UUID,
      { title: 'Zomato', amount: 420 },
      'expense',
      lookup
    );
    expect(updated.title).toBe('Zomato');
    expect(updated.amount).toBe(420);

    // Delete transaction
    const eqDelUser = vi.fn().mockResolvedValue({ error: null });
    const eqDelId = vi.fn().mockReturnValue({ eq: eqDelUser });
    const deleteFn = vi.fn().mockReturnValue({ eq: eqDelId });
    mockFrom.mockReturnValueOnce({ delete: deleteFn });

    await expect(deleteTransaction(TX_UUID)).resolves.toBeUndefined();
    expect(eqDelId).toHaveBeenCalledWith('id', TX_UUID);
    expect(eqDelUser).toHaveBeenCalledWith('user_id', USER_ID);
  });

  it('throws on DB error instead of returning false success', async () => {
    const singleInsert = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'new row violates row-level security policy' },
    });
    const selectInsert = vi.fn().mockReturnValue({ single: singleInsert });
    const insertFn = vi.fn().mockReturnValue({ select: selectInsert });
    mockFrom.mockReturnValueOnce({ insert: insertFn });

    await expect(
      addTransaction(
        {
          title: 'Test',
          amount: 100,
          date: '2026-12-10',
          type: 'expense',
          category: 'Uncategorized',
          paymentMethod: 'UPI',
          description: '',
          source: 'manual',
          categorizationMethod: 'manual',
        },
        lookup
      )
    ).rejects.toThrow('Failed to add transaction');
  });

  it('upserts Overall budget with NULL category_id and copies previous month budgets', async () => {
    const overallDbRow = {
      id: BDG_UUID,
      user_id: USER_ID,
      category_id: null,
      is_overall: true,
      monthly_limit: 25000,
      month_start: '2026-12-01',
    };

    // Upsert check existing (returns null) -> insert
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const isNullCat = vi.fn().mockReturnValue({ maybeSingle });
    const eqMonth = vi.fn().mockReturnValue({ is: isNullCat });
    const eqUser = vi.fn().mockReturnValue({ eq: eqMonth });
    const selectExisting = vi.fn().mockReturnValue({ eq: eqUser });
    mockFrom.mockReturnValueOnce({ select: selectExisting });

    const singleCreate = vi.fn().mockResolvedValue({ data: overallDbRow, error: null });
    const selectCreate = vi.fn().mockReturnValue({ single: singleCreate });
    const insertCreate = vi.fn().mockReturnValue({ select: selectCreate });
    mockFrom.mockReturnValueOnce({ insert: insertCreate });

    const saved = await upsertBudget(
      { category: 'Overall', monthlyLimit: 25000, month: '2026-12' },
      lookup
    );
    expect(saved.category).toBe('Overall');
    expect(saved.id).toBe(BDG_UUID);

    // Copy previous month budgets
    const prevRows = [
      {
        id: BDG_UUID,
        user_id: USER_ID,
        category_id: FOOD_CAT_ID,
        is_overall: false,
        monthly_limit: 7000,
        month_start: '2026-11-01',
      },
    ];
    const eqSrcMonth = vi.fn().mockResolvedValue({ data: prevRows, error: null });
    const eqSrcUser = vi.fn().mockReturnValue({ eq: eqSrcMonth });
    const selectSrc = vi.fn().mockReturnValue({ eq: eqSrcUser });

    const eqTgtMonth = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqTgtUser = vi.fn().mockReturnValue({ eq: eqTgtMonth });
    const selectTgt = vi.fn().mockReturnValue({ eq: eqTgtUser });

    mockFrom
      .mockReturnValueOnce({ select: selectSrc })
      .mockReturnValueOnce({ select: selectTgt });

    const copiedRow = { ...prevRows[0], month_start: '2026-12-01' };
    const selectCopied = vi.fn().mockResolvedValue({ data: [copiedRow], error: null });
    const insertCopied = vi.fn().mockReturnValue({ select: selectCopied });
    mockFrom.mockReturnValueOnce({ insert: insertCopied });

    const copied = await copyBudgetsFromPreviousMonth('2026-11', '2026-12', lookup);
    expect(copied).toHaveLength(1);
    expect(copied[0].category).toBe('Food & Dining');
    expect(copied[0].month).toBe('2026-12');
  });

  it('updates profile full_name, monthly_budget, and currency_code', async () => {
    mockUpdateUser.mockResolvedValue({ data: { user: {} }, error: null });
    const updatedProfile = {
      id: USER_ID,
      full_name: 'Karan Mehta',
      avatar_url: null,
      currency_code: 'INR',
      monthly_budget: 35000,
    };

    const singleProf = vi.fn().mockResolvedValue({ data: updatedProfile, error: null });
    const selectProf = vi.fn().mockReturnValue({ single: singleProf });
    const eqProf = vi.fn().mockReturnValue({ select: selectProf });
    const updateProf = vi.fn().mockReturnValue({ eq: eqProf });
    mockFrom.mockReturnValueOnce({ update: updateProf });

    const res = await updateCurrentProfile({
      fullName: 'Karan Mehta',
      monthlyBudget: 35000,
      currencyCode: 'INR',
    });

    expect(mockUpdateUser).toHaveBeenCalledWith({
      data: { full_name: 'Karan Mehta', display_name: 'Karan Mehta' },
    });
    expect(res.full_name).toBe('Karan Mehta');
    expect(res.monthly_budget).toBe(35000);
  });

  it('creates an import_batches record and batch-inserts transactions', async () => {
    const batchRow = {
      id: BATCH_UUID,
      user_id: USER_ID,
      source: 'csv',
      filename: 'statement.csv',
      rows_detected: 2,
      rows_imported: 1,
      rows_skipped: 1,
      status: 'processing',
      created_at: '2026-12-10T10:00:00Z',
    };
    const txRow = {
      id: TX_UUID,
      user_id: USER_ID,
      merchant: 'Swiggy',
      amount: 500,
      transaction_type: 'expense',
      category_id: FOOD_CAT_ID,
      payment_method: 'UPI',
      transaction_date: '2026-12-10',
      description: 'UPI/SWIGGY',
      source: 'csv',
      categorization_method: 'automatic',
      external_reference: `batch:${BATCH_UUID}`,
      created_at: '2026-12-10T10:00:00Z',
      updated_at: '2026-12-10T10:00:00Z',
    };

    // 1. Insert import_batches
    const singleBatch = vi.fn().mockResolvedValue({ data: batchRow, error: null });
    const selectBatch = vi.fn().mockReturnValue({ single: singleBatch });
    const insertBatch = vi.fn().mockReturnValue({ select: selectBatch });
    mockFrom.mockReturnValueOnce({ insert: insertBatch });

    // 2. Insert transactions batch
    const selectTx = vi.fn().mockResolvedValue({ data: [txRow], error: null });
    const insertTx = vi.fn().mockReturnValue({ select: selectTx });
    mockFrom.mockReturnValueOnce({ insert: insertTx });

    // 3. Finalize import_batches
    const singleFin = vi.fn().mockResolvedValue({
      data: { ...batchRow, status: 'completed' },
      error: null,
    });
    const selectFin = vi.fn().mockReturnValue({ single: singleFin });
    const eqFinUser = vi.fn().mockReturnValue({ select: selectFin });
    const eqFinId = vi.fn().mockReturnValue({ eq: eqFinUser });
    const updateFin = vi.fn().mockReturnValue({ eq: eqFinId });
    mockFrom.mockReturnValueOnce({ update: updateFin });

    const res = await importTransactionsBatch({
      source: 'CSV',
      filename: 'statement.csv',
      rowsDetected: 2,
      rowsSkipped: 1,
      transactions: [
        {
          title: 'Swiggy',
          amount: 500,
          date: '2026-12-10',
          type: 'expense',
          category: 'Food & Dining',
          paymentMethod: 'UPI',
          description: 'UPI/SWIGGY',
          source: 'CSV',
          categorizationMethod: 'automatic',
        },
      ],
      lookup,
    });

    expect(res.batch.status).toBe('completed');
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].source).toBe('CSV');
    expect(res.transactions[0].id).toBe(TX_UUID);

    // Also verify empty addTransactionsBatch returns []
    await expect(addTransactionsBatch([], lookup)).resolves.toEqual([]);
  });
});
