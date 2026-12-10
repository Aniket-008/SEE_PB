import type {
  Budget,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionSource,
  TransactionType,
  UserSettings,
} from '../types/finance';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../types/finance';
import { fetchBudgets, upsertBudget } from './budgetService';
import type { CategoryLookup } from './categoryService';
import { updateCurrentProfile } from './profileService';
import {
  addTransactionsBatch,
  BatchTransactionInput,
  fetchExistingExternalReferences,
} from './transactionService';

export const LEGACY_STORAGE_KEYS = {
  TRANSACTIONS_V2: 'spendsense_transactions_v2',
  BUDGETS_V2: 'spendsense_budgets_v2',
  SETTINGS_V2: 'spendsense_settings_v2',
  INITIALIZED_V2: 'spendsense_initialized_v2',
  TRANSACTIONS_V1: 'spendsense_transactions_v1',
  BUDGETS_V1: 'spendsense_budgets_v1',
  SETTINGS_V1: 'spendsense_settings_v1',
  INITIALIZED_V1: 'spendsense_initialized_v1',
} as const;

const MIGRATION_MARKER_PREFIX = 'spendsense_supabase_migration_v1_';

export interface MigrationMarker {
  status: 'completed' | 'skipped';
  updatedAt: string;
  importedTransactions: number;
  importedBudgets: number;
}

export interface LocalDataSnapshot {
  realTransactions: Transaction[];
  demoTransactions: Transaction[];
  budgets: Budget[];
  monthlyBudgetPreference: number | null;
  hasAnyData: boolean;
}

export interface MigrationExecutionResult {
  importedTransactions: number;
  skippedAlreadyMigrated: number;
  importedBudgets: number;
  verified: boolean;
}

const VALID_CATEGORIES = new Set<string>([
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
  'Uncategorized',
]);
const VALID_METHODS = new Set<string>(PAYMENT_METHODS);

export function getMigrationMarkerKey(userId: string): string {
  return `${MIGRATION_MARKER_PREFIX}${userId}`;
}

export function getMigrationMarker(userId: string): MigrationMarker | null {
  try {
    const raw = localStorage.getItem(getMigrationMarkerKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MigrationMarker>;
    if (parsed.status === 'completed' || parsed.status === 'skipped') {
      return {
        status: parsed.status,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        importedTransactions: parsed.importedTransactions ?? 0,
        importedBudgets: parsed.importedBudgets ?? 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeMigrationMarker(userId: string, marker: MigrationMarker): void {
  try {
    localStorage.setItem(getMigrationMarkerKey(userId), JSON.stringify(marker));
  } catch {
    // Ignore storage quota errors
  }
}

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readJsonObject<T>(key: string): Partial<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

function normalizeLegacyCategory(
  raw: unknown,
  type: TransactionType
): TransactionCategory {
  if (typeof raw !== 'string') return 'Uncategorized';
  const trimmed = raw.trim();
  if (VALID_CATEGORIES.has(trimmed)) {
    return trimmed as TransactionCategory;
  }
  if (trimmed.toLowerCase() === 'other') return 'Others';
  if (trimmed.toLowerCase() === 'income') return 'Other Income';
  if (trimmed.toLowerCase() === 'uncategorized') return 'Uncategorized';
  return type === 'income' ? 'Other Income' : 'Others';
}

function normalizeLegacyTransaction(raw: unknown): Transaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const title = typeof r.title === 'string' ? r.title.trim() : '';
  const amount = Number(r.amount);
  const date = typeof r.date === 'string' ? r.date.trim().slice(0, 10) : '';
  if (!title || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const type: TransactionType = r.type === 'income' ? 'income' : 'expense';
  const source: TransactionSource =
    r.source === 'CSV' || r.source === 'SMS' || r.source === 'demo'
      ? r.source
      : 'manual';
  const paymentMethod: PaymentMethod =
    typeof r.paymentMethod === 'string' && VALID_METHODS.has(r.paymentMethod)
      ? (r.paymentMethod as PaymentMethod)
      : 'UPI';

  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '',
    title,
    amount: Math.round(amount * 100) / 100,
    date,
    type,
    category: normalizeLegacyCategory(r.category, type),
    paymentMethod,
    description: typeof r.description === 'string' ? r.description.trim() : '',
    source,
    categorizationMethod:
      r.categorizationMethod === 'manual' ? 'manual' : 'automatic',
    createdAt:
      typeof r.createdAt === 'string' && r.createdAt
        ? r.createdAt
        : new Date().toISOString(),
  };
}

function normalizeLegacyBudget(raw: unknown): Budget | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const monthlyLimit = Number(r.monthlyLimit);
  const month = typeof r.month === 'string' ? r.month.trim().slice(0, 7) : '';
  if (
    !Number.isFinite(monthlyLimit) ||
    monthlyLimit <= 0 ||
    !/^\d{4}-\d{2}$/.test(month)
  ) {
    return null;
  }

  const rawCat = typeof r.category === 'string' ? r.category.trim() : '';
  if (rawCat === 'Overall') {
    return {
      id: typeof r.id === 'string' ? r.id : '',
      category: 'Overall',
      monthlyLimit: Math.round(monthlyLimit * 100) / 100,
      month,
    };
  }

  const mappedCat = normalizeLegacyCategory(rawCat, 'expense');
  if (!EXPENSE_CATEGORIES.includes(mappedCat as (typeof EXPENSE_CATEGORIES)[number])) {
    return null;
  }

  return {
    id: typeof r.id === 'string' ? r.id : '',
    category: mappedCat as Budget['category'],
    monthlyLimit: Math.round(monthlyLimit * 100) / 100,
    month,
  };
}

/**
 * Inspects v2 and legacy v1 LocalStorage keys for migratable data if this user hasn't migrated/skipped yet.
 */
export function inspectPendingLocalMigration(
  userId: string
): LocalDataSnapshot | null {
  if (!userId || getMigrationMarker(userId)) {
    return null;
  }

  const v2Txs = readJsonArray<unknown>(LEGACY_STORAGE_KEYS.TRANSACTIONS_V2);
  const v1Txs = readJsonArray<unknown>(LEGACY_STORAGE_KEYS.TRANSACTIONS_V1);
  const rawTxs = v2Txs.length > 0 ? v2Txs : v1Txs;

  const v2Budgets = readJsonArray<unknown>(LEGACY_STORAGE_KEYS.BUDGETS_V2);
  const v1Budgets = readJsonArray<unknown>(LEGACY_STORAGE_KEYS.BUDGETS_V1);
  const rawBudgets = v2Budgets.length > 0 ? v2Budgets : v1Budgets;

  const v2Settings = readJsonObject<UserSettings>(LEGACY_STORAGE_KEYS.SETTINGS_V2);
  const v1Settings = readJsonObject<UserSettings>(LEGACY_STORAGE_KEYS.SETTINGS_V1);
  const rawSettings = v2Settings || v1Settings;

  const normalizedTxs = rawTxs
    .map(normalizeLegacyTransaction)
    .filter((t): t is Transaction => t !== null);

  const realTransactions = normalizedTxs.filter((t) => t.source !== 'demo');
  const demoTransactions = normalizedTxs.filter((t) => t.source === 'demo');

  const budgets = rawBudgets
    .map(normalizeLegacyBudget)
    .filter((b): b is Budget => b !== null);

  const prefNum = Number(rawSettings?.monthlyBudgetPreference);
  const monthlyBudgetPreference =
    Number.isFinite(prefNum) && prefNum > 0 ? prefNum : null;

  const hasAnyData =
    realTransactions.length > 0 ||
    demoTransactions.length > 0 ||
    budgets.length > 0;

  if (!hasAnyData) {
    return null;
  }

  return {
    realTransactions,
    demoTransactions,
    budgets,
    monthlyBudgetPreference,
    hasAnyData,
  };
}

export function buildLegacyExternalReference(
  tx: Transaction,
  index: number
): string {
  if (tx.id && tx.id.trim()) {
    return `legacy_ls:${tx.id.trim()}`;
  }
  const slug = tx.title
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 24);
  return `legacy_ls:${tx.date}:${tx.amount.toFixed(2)}:${tx.type}:${slug}:${index}`;
}

export function clearLegacyFinancialStorage(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEYS.TRANSACTIONS_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.BUDGETS_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.SETTINGS_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.INITIALIZED_V2);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.TRANSACTIONS_V1);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.BUDGETS_V1);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.SETTINGS_V1);
    localStorage.removeItem(LEGACY_STORAGE_KEYS.INITIALIZED_V1);
  } catch {
    // Ignore storage removal errors
  }
}

export function skipLocalMigration(userId: string): void {
  writeMigrationMarker(userId, {
    status: 'skipped',
    updatedAt: new Date().toISOString(),
    importedTransactions: 0,
    importedBudgets: 0,
  });
}

/**
 * Idempotently migrates LocalStorage data to Supabase for the authenticated user,
 * verifies every migrated transaction and budget in PostgreSQL, and only then
 * marks the migration complete and deletes legacy LocalStorage keys.
 */
export async function migrateLocalDataToSupabase(params: {
  userId: string;
  snapshot: LocalDataSnapshot;
  includeDemo: boolean;
  lookup: CategoryLookup;
}): Promise<MigrationExecutionResult> {
  const { userId, snapshot, includeDemo, lookup } = params;

  const selectedTxs = includeDemo
    ? [...snapshot.realTransactions, ...snapshot.demoTransactions]
    : [...snapshot.realTransactions];

  const candidatePairs = selectedTxs.map((tx, idx) => ({
    tx,
    externalReference: buildLegacyExternalReference(tx, idx),
  }));

  const expectedRefs = candidatePairs.map((c) => c.externalReference);
  const existingRefs = await fetchExistingExternalReferences(expectedRefs);

  const missingInputs: BatchTransactionInput[] = [];
  const seenInBatch = new Set<string>();

  for (const { tx, externalReference } of candidatePairs) {
    if (existingRefs.has(externalReference) || seenInBatch.has(externalReference)) {
      continue;
    }
    seenInBatch.add(externalReference);
    missingInputs.push({
      title: tx.title,
      amount: tx.amount,
      date: tx.date,
      type: tx.type,
      category: tx.category,
      paymentMethod: tx.paymentMethod,
      description: tx.description,
      source: tx.source,
      categorizationMethod: tx.categorizationMethod,
      externalReference,
    });
  }

  let importedTransactions = 0;
  if (missingInputs.length > 0) {
    const persisted = await addTransactionsBatch(missingInputs, lookup);
    importedTransactions = persisted.length;
  }

  let importedBudgets = 0;
  for (const b of snapshot.budgets) {
    await upsertBudget(
      {
        category: b.category,
        monthlyLimit: b.monthlyLimit,
        month: b.month,
      },
      lookup
    );
    importedBudgets += 1;
  }

  if (snapshot.monthlyBudgetPreference) {
    await updateCurrentProfile({
      monthlyBudget: snapshot.monthlyBudgetPreference,
    });
  }

  // Verify persistence in PostgreSQL BEFORE marking complete or clearing LocalStorage
  if (expectedRefs.length > 0) {
    const verifiedRefs = await fetchExistingExternalReferences(expectedRefs);
    const missingAfterInsert = expectedRefs.filter((r) => !verifiedRefs.has(r));
    if (missingAfterInsert.length > 0) {
      throw new Error(
        `Migration verification incomplete (${missingAfterInsert.length} transactions missing in database). LocalStorage data was preserved.`
      );
    }
  }

  if (snapshot.budgets.length > 0) {
    const dbBudgets = await fetchBudgets(lookup);
    const dbBudgetKeys = new Set(
      dbBudgets.map((b) => `${b.month}::${b.category}`)
    );
    const missingBudgets = snapshot.budgets.filter(
      (b) => !dbBudgetKeys.has(`${b.month}::${b.category}`)
    );
    if (missingBudgets.length > 0) {
      throw new Error(
        `Migration verification incomplete (${missingBudgets.length} budgets missing in database). LocalStorage data was preserved.`
      );
    }
  }

  // Verified! Now mark complete for this user and clean legacy financial storage
  writeMigrationMarker(userId, {
    status: 'completed',
    updatedAt: new Date().toISOString(),
    importedTransactions,
    importedBudgets,
  });
  clearLegacyFinancialStorage();

  return {
    importedTransactions,
    skippedAlreadyMigrated: candidatePairs.length - missingInputs.length,
    importedBudgets,
    verified: true,
  };
}
