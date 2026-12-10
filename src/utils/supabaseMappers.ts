import {
  AppearanceTheme,
  Budget,
  CategorizationMethod,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionSource,
  TransactionType,
  UserSettings,
} from '../types/finance';
import type {
  DbBudget,
  DbBudgetUpsert,
  DbCategory,
  DbImportBatchInsert,
  DbMerchantRule,
  DbProfile,
  DbProfileUpdate,
  DbTransaction,
  DbTransactionInsert,
  DbTransactionSource,
  DbTransactionUpdate,
} from '../types/database';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const EXPENSE_SET = new Set<string>(EXPENSE_CATEGORIES);
const INCOME_SET = new Set<string>(INCOME_CATEGORIES);
const PAYMENT_SET = new Set<string>(PAYMENT_METHODS);

/**
 * Legacy category aliases from the initial SQL migration:
 * - 'Other' (expense) -> 'Others'
 * - 'Income' (income) -> 'Other Income'
 */
const LEGACY_CATEGORY_ALIASES: Record<string, TransactionCategory> = {
  other: 'Others',
  income: 'Other Income',
};

export interface CategoryLookup {
  byId: Map<string, DbCategory>;
  expenseByLowerName: Map<string, DbCategory>;
  incomeByLowerName: Map<string, DbCategory>;
}

export interface MappedMerchantRule {
  id: string;
  keyword: string;
  category: TransactionCategory;
  type: TransactionType;
  matchType: string;
}

export function isValidUuid(value: string | null | undefined): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function normalizeSourceToDb(
  source: TransactionSource | string
): DbTransactionSource {
  const lower = source.trim().toLowerCase();
  if (lower === 'csv') return 'csv';
  if (lower === 'sms') return 'sms';
  if (lower === 'demo') return 'demo';
  return 'manual';
}

export function normalizeSourceFromDb(
  source: DbTransactionSource | string
): TransactionSource {
  const lower = source.trim().toLowerCase();
  if (lower === 'csv') return 'CSV';
  if (lower === 'sms') return 'SMS';
  if (lower === 'demo') return 'demo';
  return 'manual';
}

export function monthKeyToMonthStart(monthKey: string): string {
  const trimmed = monthKey.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return `${trimmed.slice(0, 7)}-01`;
  }
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    return `${trimmed}-01`;
  }
  throw new Error(`Invalid month key "${monthKey}". Expected YYYY-MM.`);
}

export function monthStartToMonthKey(monthStart: string): string {
  const trimmed = monthStart.trim();
  if (/^\d{4}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  return trimmed;
}

function normalizePaymentMethod(raw: string | null | undefined): PaymentMethod {
  if (raw && PAYMENT_SET.has(raw)) {
    return raw as PaymentMethod;
  }
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'upi') return 'UPI';
  if (lower.includes('debit')) return 'Debit Card';
  if (lower.includes('credit')) return 'Credit Card';
  if (lower.includes('net')) return 'Net Banking';
  if (lower === 'cash') return 'Cash';
  return 'UPI';
}

function normalizeTransactionCategory(
  rawName: string | null | undefined,
  type: TransactionType
): TransactionCategory {
  if (!rawName) return 'Uncategorized';
  const trimmed = rawName.trim();
  if (!trimmed || trimmed.toLowerCase() === 'uncategorized') {
    return 'Uncategorized';
  }
  if (EXPENSE_SET.has(trimmed) || INCOME_SET.has(trimmed)) {
    return trimmed as TransactionCategory;
  }
  const alias = LEGACY_CATEGORY_ALIASES[trimmed.toLowerCase()];
  if (alias) return alias;
  return type === 'income' ? 'Other Income' : 'Others';
}

export function buildCategoryLookup(categories: DbCategory[]): CategoryLookup {
  const byId = new Map<string, DbCategory>();
  const expenseByLowerName = new Map<string, DbCategory>();
  const incomeByLowerName = new Map<string, DbCategory>();

  // Insert system categories first so user custom overrides (if any) can coexist predictably
  const ordered = [...categories].sort((a, b) =>
    a.is_system === b.is_system ? 0 : a.is_system ? -1 : 1
  );

  for (const cat of ordered) {
    byId.set(cat.id, cat);
    const key = cat.name.trim().toLowerCase();
    if (cat.category_type === 'income') {
      incomeByLowerName.set(key, cat);
    } else {
      expenseByLowerName.set(key, cat);
    }
  }

  return { byId, expenseByLowerName, incomeByLowerName };
}

export function resolveCategoryIdForName(
  categoryName: TransactionCategory,
  type: TransactionType,
  lookup: CategoryLookup
): string | null {
  if (categoryName === 'Uncategorized') {
    return null;
  }

  const normalized = categoryName.trim().toLowerCase();
  const pool =
    type === 'income' ? lookup.incomeByLowerName : lookup.expenseByLowerName;

  const exact = pool.get(normalized);
  if (exact) return exact.id;

  // Map legacy aliases bidirectionally ('Other' <-> 'Others', 'Income' <-> 'Other Income')
  if (normalized === 'others') {
    return pool.get('other')?.id ?? null;
  }
  if (normalized === 'other') {
    return pool.get('others')?.id ?? null;
  }
  if (normalized === 'other income') {
    return pool.get('income')?.id ?? null;
  }
  if (normalized === 'income') {
    return pool.get('other income')?.id ?? null;
  }

  return null;
}

export function resolveCategoryNameForId(
  categoryId: string | null,
  type: TransactionType,
  lookup: CategoryLookup
): TransactionCategory {
  if (!categoryId) return 'Uncategorized';
  const row = lookup.byId.get(categoryId);
  if (!row) return 'Uncategorized';
  return normalizeTransactionCategory(row.name, type);
}

export function dbTransactionToApp(
  row: DbTransaction,
  lookup: CategoryLookup
): Transaction {
  const type: TransactionType =
    row.transaction_type === 'income' ? 'income' : 'expense';
  const amount = Number(row.amount);
  const categorizationMethod: CategorizationMethod =
    row.categorization_method === 'manual' ? 'manual' : 'automatic';

  return {
    id: row.id,
    title: row.merchant,
    amount: Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0,
    date: row.transaction_date.slice(0, 10),
    type,
    category: resolveCategoryNameForId(row.category_id, type, lookup),
    paymentMethod: normalizePaymentMethod(row.payment_method),
    description: row.description ?? '',
    source: normalizeSourceFromDb(row.source),
    categorizationMethod,
    createdAt: row.created_at,
  };
}

export function appTransactionToDbInsert(
  tx: Omit<Transaction, 'id' | 'createdAt'>,
  userId: string,
  lookup: CategoryLookup,
  externalReference?: string | null
): DbTransactionInsert {
  return {
    user_id: userId,
    merchant: tx.title.trim(),
    amount: Math.round(tx.amount * 100) / 100,
    transaction_type: tx.type,
    category_id: resolveCategoryIdForName(tx.category, tx.type, lookup),
    payment_method: tx.paymentMethod,
    transaction_date: tx.date.slice(0, 10),
    description: tx.description.trim() ? tx.description.trim() : null,
    source: normalizeSourceToDb(tx.source),
    categorization_method: tx.categorizationMethod,
    ...(externalReference !== undefined
      ? { external_reference: externalReference }
      : {}),
  };
}

export function appTransactionToDbUpdate(
  updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>,
  currentType: TransactionType,
  lookup: CategoryLookup
): DbTransactionUpdate {
  const nextType = updates.type ?? currentType;
  const payload: DbTransactionUpdate = {};

  if (updates.title !== undefined) {
    payload.merchant = updates.title.trim();
  }
  if (updates.amount !== undefined) {
    payload.amount = Math.round(updates.amount * 100) / 100;
  }
  if (updates.type !== undefined) {
    payload.transaction_type = updates.type;
  }
  if (updates.category !== undefined) {
    payload.category_id = resolveCategoryIdForName(
      updates.category,
      nextType,
      lookup
    );
  }
  if (updates.paymentMethod !== undefined) {
    payload.payment_method = updates.paymentMethod;
  }
  if (updates.date !== undefined) {
    payload.transaction_date = updates.date.slice(0, 10);
  }
  if (updates.description !== undefined) {
    const trimmed = updates.description.trim();
    payload.description = trimmed ? trimmed : null;
  }
  if (updates.source !== undefined) {
    payload.source = normalizeSourceToDb(updates.source);
  }
  if (updates.categorizationMethod !== undefined) {
    payload.categorization_method = updates.categorizationMethod;
  }

  return payload;
}

export function dbBudgetToApp(
  row: DbBudget,
  lookup: CategoryLookup
): Budget | null {
  const monthlyLimit = Number(row.monthly_limit);
  const safeLimit = Number.isFinite(monthlyLimit)
    ? Math.round(monthlyLimit * 100) / 100
    : 0;
  const month = monthStartToMonthKey(row.month_start);

  if (row.is_overall || row.category_id === null) {
    return {
      id: row.id,
      category: 'Overall',
      monthlyLimit: safeLimit,
      month,
    };
  }

  const catName = resolveCategoryNameForId(row.category_id, 'expense', lookup);
  if (!EXPENSE_SET.has(catName)) {
    return null;
  }

  return {
    id: row.id,
    category: catName as Budget['category'],
    monthlyLimit: safeLimit,
    month,
  };
}

export function appBudgetToDbUpsert(
  input: {
    id?: string;
    category: Budget['category'];
    monthlyLimit: number;
    month: string;
  },
  userId: string,
  lookup: CategoryLookup
): DbBudgetUpsert {
  const monthlyLimit = Math.round(input.monthlyLimit * 100) / 100;
  if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
    throw new Error('Monthly budget limit must be greater than zero.');
  }

  const monthStart = monthKeyToMonthStart(input.month);
  const includeUuid = isValidUuid(input.id) ? { id: input.id!.trim() } : {};

  if (input.category === 'Overall') {
    return {
      ...includeUuid,
      user_id: userId,
      category_id: null,
      is_overall: true,
      monthly_limit: monthlyLimit,
      month_start: monthStart,
    };
  }

  const categoryId = resolveCategoryIdForName(input.category, 'expense', lookup);
  if (!categoryId) {
    throw new Error(
      `Expense category "${input.category}" was not found in database categories.`
    );
  }

  return {
    ...includeUuid,
    user_id: userId,
    category_id: categoryId,
    is_overall: false,
    monthly_limit: monthlyLimit,
    month_start: monthStart,
  };
}

export function dbProfileToUserSettings(
  profile: DbProfile | null,
  authEmail: string,
  fallbackDisplayName: string,
  theme: AppearanceTheme = 'light'
): UserSettings {
  const parsedBudget =
    profile?.monthly_budget !== null && profile?.monthly_budget !== undefined
      ? Number(profile.monthly_budget)
      : NaN;

  return {
    displayName: profile?.full_name?.trim() || fallbackDisplayName || 'User',
    email: authEmail,
    currency: 'INR',
    monthlyBudgetPreference:
      Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 25000,
    theme,
  };
}

export function userSettingsToDbProfileUpdate(
  updates: Partial<Pick<UserSettings, 'displayName' | 'monthlyBudgetPreference'>>
): DbProfileUpdate {
  const payload: DbProfileUpdate = {};
  if (updates.displayName !== undefined) {
    payload.full_name = updates.displayName.trim() || null;
  }
  if (updates.monthlyBudgetPreference !== undefined) {
    payload.monthly_budget =
      Math.round(updates.monthlyBudgetPreference * 100) / 100;
  }
  return payload;
}

export function dbMerchantRuleToApp(
  row: DbMerchantRule,
  lookup: CategoryLookup
): MappedMerchantRule | null {
  const cat = lookup.byId.get(row.category_id);
  if (!cat) return null;
  const type: TransactionType =
    cat.category_type === 'income' ? 'income' : 'expense';
  return {
    id: row.id,
    keyword: row.keyword,
    category: normalizeTransactionCategory(cat.name, type),
    type,
    matchType: row.match_type,
  };
}

export function buildImportBatchInsert(input: {
  userId: string;
  source: 'CSV' | 'SMS' | 'csv' | 'sms';
  filename: string | null;
  rowsDetected: number;
  rowsImported: number;
  rowsSkipped: number;
  status?: string;
}): DbImportBatchInsert {
  const normalizedSource =
    input.source.toLowerCase() === 'sms' ? 'sms' : 'csv';
  return {
    user_id: input.userId,
    source: normalizedSource,
    filename: input.filename,
    rows_detected: input.rowsDetected,
    rows_imported: input.rowsImported,
    rows_skipped: input.rowsSkipped,
    status: input.status ?? 'completed',
  };
}
