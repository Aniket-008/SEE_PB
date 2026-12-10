import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbCategory } from '../../types/database';
import { createCategoryLookup } from '../../services/categoryService';
import {
  getMigrationMarker,
  inspectPendingLocalMigration,
  LEGACY_STORAGE_KEYS,
  migrateLocalDataToSupabase,
  skipLocalMigration,
} from '../../services/localMigrationService';
import { createDemoBudgets, createDemoTransactions } from '../demoData';
import { isDuplicateTransaction } from '../dateAndAmount';

// Minimal in-memory localStorage polyfill for Node Vitest environment
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => (storageMap.has(key) ? storageMap.get(key)! : null),
  setItem: (key: string, value: string) => {
    storageMap.set(key, String(value));
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};
Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
});

const mockFetchExistingRefs = vi.fn();
const mockAddTransactionsBatch = vi.fn();
const mockUpsertBudget = vi.fn();
const mockFetchBudgets = vi.fn();
const mockUpdateCurrentProfile = vi.fn();

vi.mock('../../services/transactionService', () => ({
  fetchExistingExternalReferences: (...args: unknown[]) =>
    mockFetchExistingRefs(...args),
  addTransactionsBatch: (...args: unknown[]) => mockAddTransactionsBatch(...args),
}));

vi.mock('../../services/budgetService', () => ({
  upsertBudget: (...args: unknown[]) => mockUpsertBudget(...args),
  fetchBudgets: (...args: unknown[]) => mockFetchBudgets(...args),
}));

vi.mock('../../services/profileService', () => ({
  updateCurrentProfile: (...args: unknown[]) =>
    mockUpdateCurrentProfile(...args),
}));

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const FOOD_ID = '11111111-1111-4111-8111-111111111101';
const OTHERS_ID = '11111111-1111-4111-8111-111111111102';

const CATEGORIES: DbCategory[] = [
  {
    id: FOOD_ID,
    user_id: null,
    name: 'Food & Dining',
    category_type: 'expense',
    colour: '#FFA32A',
    icon: 'utensils',
    is_system: true,
  },
  {
    id: OTHERS_ID,
    user_id: null,
    name: 'Others',
    category_type: 'expense',
    colour: '#B6C1CA',
    icon: 'receipt',
    is_system: true,
  },
];

describe('LocalStorage Migration & Demo Data Handling', () => {
  const lookup = createCategoryLookup(CATEGORIES);

  beforeEach(() => {
    storageMap.clear();
    vi.clearAllMocks();
  });

  function seedLegacyV2Data() {
    localStorage.setItem(
      LEGACY_STORAGE_KEYS.TRANSACTIONS_V2,
      JSON.stringify([
        {
          id: 'tx_real_1',
          title: 'Swiggy',
          amount: 420,
          date: '2026-12-08',
          type: 'expense',
          category: 'Food & Dining',
          paymentMethod: 'UPI',
          description: 'Dinner',
          source: 'manual',
          categorizationMethod: 'automatic',
          createdAt: '2026-12-08T12:00:00Z',
        },
        {
          id: 'tx_real_2',
          title: 'Local Tailor',
          amount: 250,
          date: '2026-12-07',
          type: 'expense',
          category: 'Other', // legacy label
          paymentMethod: 'Cash',
          description: '',
          source: 'manual',
          categorizationMethod: 'manual',
          createdAt: '2026-12-07T10:00:00Z',
        },
        {
          id: 'demo_1',
          title: 'Zomato',
          amount: 485,
          date: '2026-12-10',
          type: 'expense',
          category: 'Food & Dining',
          paymentMethod: 'UPI',
          description: 'Demo entry',
          source: 'demo',
          categorizationMethod: 'automatic',
          createdAt: '2026-12-10T10:00:00Z',
        },
      ])
    );
    localStorage.setItem(
      LEGACY_STORAGE_KEYS.BUDGETS_V2,
      JSON.stringify([
        {
          id: 'bdg_1',
          category: 'Overall',
          monthlyLimit: 30000,
          month: '2026-12',
        },
      ])
    );
    localStorage.setItem(
      LEGACY_STORAGE_KEYS.SETTINGS_V2,
      JSON.stringify({ monthlyBudgetPreference: 30000 })
    );
    localStorage.setItem(LEGACY_STORAGE_KEYS.INITIALIZED_V2, 'true');
  }

  it('detects real vs demo transactions and keeps per-user migration markers isolated', () => {
    seedLegacyV2Data();

    const snapA = inspectPendingLocalMigration(USER_A);
    expect(snapA).not.toBeNull();
    expect(snapA?.realTransactions).toHaveLength(2);
    expect(snapA?.demoTransactions).toHaveLength(1);
    expect(snapA?.budgets).toHaveLength(1);
    expect(snapA?.realTransactions[1].category).toBe('Others');

    // User A skips migration -> User A is marked skipped, but User B still sees pending migration
    skipLocalMigration(USER_A);
    expect(getMigrationMarker(USER_A)?.status).toBe('skipped');
    expect(inspectPendingLocalMigration(USER_A)).toBeNull();

    const snapB = inspectPendingLocalMigration(USER_B);
    expect(snapB).not.toBeNull();
    expect(snapB?.realTransactions).toHaveLength(2);
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TRANSACTIONS_V2)).not.toBeNull();
  });

  it('migrates idempotently, verifies in DB, and clears LocalStorage only after verification', async () => {
    seedLegacyV2Data();
    const snapshot = inspectPendingLocalMigration(USER_A)!;

    // First pre-check: 1 of 2 already migrated (simulating retry after partial failure)
    mockFetchExistingRefs
      .mockResolvedValueOnce(new Set(['legacy_ls:tx_real_1']))
      // Post-insert verification check: both present in PostgreSQL
      .mockResolvedValueOnce(
        new Set(['legacy_ls:tx_real_1', 'legacy_ls:tx_real_2'])
      );

    mockAddTransactionsBatch.mockResolvedValueOnce([
      {
        id: 'uuid-from-db-2',
        title: 'Local Tailor',
        amount: 250,
        date: '2026-12-07',
        type: 'expense',
        category: 'Others',
        paymentMethod: 'Cash',
        description: '',
        source: 'manual',
        categorizationMethod: 'manual',
        createdAt: '2026-12-10T10:00:00Z',
      },
    ]);

    mockUpsertBudget.mockResolvedValueOnce({
      id: 'uuid-budget-1',
      category: 'Overall',
      monthlyLimit: 30000,
      month: '2026-12',
    });

    mockFetchBudgets.mockResolvedValueOnce([
      {
        id: 'uuid-budget-1',
        category: 'Overall',
        monthlyLimit: 30000,
        month: '2026-12',
      },
    ]);

    mockUpdateCurrentProfile.mockResolvedValueOnce({});

    const result = await migrateLocalDataToSupabase({
      userId: USER_A,
      snapshot,
      includeDemo: false,
      lookup,
    });

    expect(result.verified).toBe(true);
    expect(result.importedTransactions).toBe(1);
    expect(result.skippedAlreadyMigrated).toBe(1);
    expect(result.importedBudgets).toBe(1);

    // Only missing transaction tx_real_2 was sent
    expect(mockAddTransactionsBatch).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          title: 'Local Tailor',
          externalReference: 'legacy_ls:tx_real_2',
        }),
      ],
      lookup
    );

    // Marker is saved and LocalStorage keys are cleaned up
    expect(getMigrationMarker(USER_A)?.status).toBe('completed');
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TRANSACTIONS_V2)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.BUDGETS_V2)).toBeNull();
  });

  it('preserves LocalStorage and avoids setting completion marker when verification fails', async () => {
    seedLegacyV2Data();
    const snapshot = inspectPendingLocalMigration(USER_A)!;

    mockFetchExistingRefs
      .mockResolvedValueOnce(new Set())
      // Verification returns missing tx_real_2!
      .mockResolvedValueOnce(new Set(['legacy_ls:tx_real_1']));
    mockAddTransactionsBatch.mockResolvedValueOnce([]);
    mockUpsertBudget.mockResolvedValueOnce({});

    await expect(
      migrateLocalDataToSupabase({
        userId: USER_A,
        snapshot,
        includeDemo: false,
        lookup,
      })
    ).rejects.toThrow('Migration verification incomplete');

    expect(getMigrationMarker(USER_A)).toBeNull();
    expect(localStorage.getItem(LEGACY_STORAGE_KEYS.TRANSACTIONS_V2)).not.toBeNull();
  });

  it('keeps demo transactions distinct from real transactions and deduplicated', () => {
    const demoTxs = createDemoTransactions();
    const demoBudgets = createDemoBudgets('2026-12');

    expect(demoTxs.every((t) => t.source === 'demo')).toBe(true);
    expect(demoBudgets.some((b) => b.category === 'Overall')).toBe(true);

    // Real user transaction matching first demo entry should be flagged as duplicate
    const firstDemo = demoTxs[0];
    const existingReal = [
      {
        ...firstDemo,
        id: 'real-uuid-1',
        source: 'manual' as const,
      },
    ];
    expect(isDuplicateTransaction(firstDemo, existingReal)).toBe(true);
  });
});
