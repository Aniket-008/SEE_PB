import { describe, expect, it } from 'vitest';
import type { DbBudget, DbCategory, DbProfile, DbTransaction } from '../../types/database';
import {
  appBudgetToDbUpsert,
  appTransactionToDbInsert,
  appTransactionToDbUpdate,
  buildCategoryLookup,
  buildImportBatchInsert,
  dbBudgetToApp,
  dbProfileToUserSettings,
  dbTransactionToApp,
  isValidUuid,
  monthKeyToMonthStart,
  monthStartToMonthKey,
  normalizeSourceFromDb,
  normalizeSourceToDb,
} from '../supabaseMappers';

const SAMPLE_CATEGORIES: DbCategory[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    user_id: null,
    name: 'Food & Dining',
    category_type: 'expense',
    colour: '#FFA32A',
    icon: 'utensils',
    is_system: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    user_id: null,
    name: 'Other',
    category_type: 'expense',
    colour: '#B6C1CA',
    icon: 'receipt',
    is_system: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    user_id: null,
    name: 'Others',
    category_type: 'expense',
    colour: '#B6C1CA',
    icon: 'receipt',
    is_system: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    user_id: null,
    name: 'Income',
    category_type: 'income',
    colour: '#049B70',
    icon: 'wallet',
    is_system: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    user_id: null,
    name: 'Salary & Stipend',
    category_type: 'income',
    colour: '#049B70',
    icon: 'briefcase',
    is_system: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    user_id: null,
    name: 'Other Income',
    category_type: 'income',
    colour: '#3195F2',
    icon: 'wallet',
    is_system: true,
  },
];

const USER_ID = '22222222-2222-4222-8222-222222222222';

describe('Supabase Schema Mappers & Alignment', () => {
  const lookup = buildCategoryLookup(SAMPLE_CATEGORIES);

  it('normalizes transaction sources bidirectionally between frontend and database', () => {
    expect(normalizeSourceToDb('manual')).toBe('manual');
    expect(normalizeSourceToDb('CSV')).toBe('csv');
    expect(normalizeSourceToDb('SMS')).toBe('sms');
    expect(normalizeSourceToDb('demo')).toBe('demo');

    expect(normalizeSourceFromDb('manual')).toBe('manual');
    expect(normalizeSourceFromDb('csv')).toBe('CSV');
    expect(normalizeSourceFromDb('sms')).toBe('SMS');
    expect(normalizeSourceFromDb('demo')).toBe('demo');
  });

  it('maps frontend transaction fields to DB columns and omits incompatible client IDs', () => {
    const insertPayload = appTransactionToDbInsert(
      {
        title: 'Zomato',
        amount: 485.5,
        date: '2026-12-10',
        type: 'expense',
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        description: 'Lunch bowl',
        source: 'CSV',
        categorizationMethod: 'automatic',
      },
      USER_ID,
      lookup
    );

    expect(insertPayload).toEqual({
      user_id: USER_ID,
      merchant: 'Zomato',
      amount: 485.5,
      transaction_type: 'expense',
      category_id: '11111111-1111-4111-8111-111111111101',
      payment_method: 'UPI',
      transaction_date: '2026-12-10',
      description: 'Lunch bowl',
      source: 'csv',
      categorization_method: 'automatic',
    });
    expect('id' in insertPayload).toBe(false);
  });

  it('maps Uncategorized to NULL category_id and preserves returned DB UUIDs on read', () => {
    const uncatInsert = appTransactionToDbInsert(
      {
        title: 'Local Kirana',
        amount: 120,
        date: '2026-12-10',
        type: 'expense',
        category: 'Uncategorized',
        paymentMethod: 'Cash',
        description: '',
        source: 'SMS',
        categorizationMethod: 'automatic',
      },
      USER_ID,
      lookup
    );
    expect(uncatInsert.category_id).toBeNull();
    expect(uncatInsert.source).toBe('sms');

    const dbRow: DbTransaction = {
      id: '33333333-3333-4333-8333-333333333333',
      user_id: USER_ID,
      merchant: 'Local Kirana',
      amount: '120.00',
      transaction_type: 'expense',
      category_id: null,
      payment_method: 'Cash',
      transaction_date: '2026-12-10',
      description: null,
      source: 'sms',
      categorization_method: 'automatic',
      external_reference: null,
      created_at: '2026-12-10T10:00:00Z',
      updated_at: '2026-12-10T10:00:00Z',
    };

    const appTx = dbTransactionToApp(dbRow, lookup);
    expect(appTx.id).toBe('33333333-3333-4333-8333-333333333333');
    expect(appTx.title).toBe('Local Kirana');
    expect(appTx.amount).toBe(120);
    expect(appTx.date).toBe('2026-12-10');
    expect(appTx.type).toBe('expense');
    expect(appTx.category).toBe('Uncategorized');
    expect(appTx.source).toBe('SMS');
    expect(appTx.createdAt).toBe('2026-12-10T10:00:00Z');
  });

  it('aligns legacy Other/Income category rows on read while writing canonical Others/Other Income', () => {
    const writeOthers = appTransactionToDbUpdate(
      { category: 'Others' },
      'expense',
      lookup
    );
    expect(writeOthers.category_id).toBe('11111111-1111-4111-8111-111111111103');

    const legacyExpenseRow: DbTransaction = {
      id: '44444444-4444-4444-8444-444444444444',
      user_id: USER_ID,
      merchant: 'Misc Store',
      amount: 200,
      transaction_type: 'expense',
      category_id: '11111111-1111-4111-8111-111111111102', // legacy 'Other'
      payment_method: 'UPI',
      transaction_date: '2026-12-09',
      description: null,
      source: 'manual',
      categorization_method: 'manual',
      external_reference: null,
      created_at: '2026-12-09T10:00:00Z',
      updated_at: '2026-12-09T10:00:00Z',
    };
    expect(dbTransactionToApp(legacyExpenseRow, lookup).category).toBe('Others');

    const legacyIncomeRow: DbTransaction = {
      ...legacyExpenseRow,
      transaction_type: 'income',
      category_id: '11111111-1111-4111-8111-111111111104', // legacy 'Income'
    };
    expect(dbTransactionToApp(legacyIncomeRow, lookup).category).toBe(
      'Other Income'
    );
  });

  it('maps Overall and Category budgets with month_start normalization and UUID checks', () => {
    expect(monthKeyToMonthStart('2026-12')).toBe('2026-12-01');
    expect(monthStartToMonthKey('2026-12-01')).toBe('2026-12');
    expect(isValidUuid('bdg_123456')).toBe(false);
    expect(isValidUuid(USER_ID)).toBe(true);

    const overallUpsert = appBudgetToDbUpsert(
      {
        id: 'bdg_legacy_local_id',
        category: 'Overall',
        monthlyLimit: 25000,
        month: '2026-12',
      },
      USER_ID,
      lookup
    );
    expect(overallUpsert).toEqual({
      user_id: USER_ID,
      category_id: null,
      is_overall: true,
      monthly_limit: 25000,
      month_start: '2026-12-01',
    });
    expect('id' in overallUpsert).toBe(false);

    const dbOverall: DbBudget = {
      id: '55555555-5555-4555-8555-555555555555',
      user_id: USER_ID,
      category_id: null,
      is_overall: true,
      monthly_limit: '25000.00',
      month_start: '2026-12-01',
    };
    expect(dbBudgetToApp(dbOverall, lookup)).toEqual({
      id: '55555555-5555-4555-8555-555555555555',
      category: 'Overall',
      monthlyLimit: 25000,
      month: '2026-12',
    });

    const foodUpsert = appBudgetToDbUpsert(
      {
        id: '66666666-6666-4666-8666-666666666666',
        category: 'Food & Dining',
        monthlyLimit: 7000,
        month: '2026-12',
      },
      USER_ID,
      lookup
    );
    expect(foodUpsert).toEqual({
      id: '66666666-6666-4666-8666-666666666666',
      user_id: USER_ID,
      category_id: '11111111-1111-4111-8111-111111111101',
      is_overall: false,
      monthly_limit: 7000,
      month_start: '2026-12-01',
    });
  });

  it('maps profiles and import_batches payloads accurately', () => {
    const profile: DbProfile = {
      id: USER_ID,
      full_name: 'Meera Krishnan',
      avatar_url: null,
      currency_code: 'INR',
      monthly_budget: '30000.00',
    };

    expect(
      dbProfileToUserSettings(profile, 'meera@example.com', 'Meera', 'dark')
    ).toEqual({
      displayName: 'Meera Krishnan',
      email: 'meera@example.com',
      currency: 'INR',
      monthlyBudgetPreference: 30000,
      theme: 'dark',
    });

    expect(
      buildImportBatchInsert({
        userId: USER_ID,
        source: 'CSV',
        filename: 'hdfc-dec.csv',
        rowsDetected: 12,
        rowsImported: 10,
        rowsSkipped: 2,
      })
    ).toEqual({
      user_id: USER_ID,
      source: 'csv',
      filename: 'hdfc-dec.csv',
      rows_detected: 12,
      rows_imported: 10,
      rows_skipped: 2,
      status: 'completed',
    });
  });
});
