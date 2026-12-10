import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { format } from 'date-fns';
import {
  CategoryLookup,
  createCategoryLookup,
  fetchCategories,
} from '../services/categoryService';
import {
  copyBudgetsFromPreviousMonth as copyBudgetsInDb,
  deleteAllBudgets as deleteAllBudgetsInDb,
  deleteBudget as deleteBudgetInDb,
  fetchBudgets,
  upsertBudget as upsertBudgetInDb,
} from '../services/budgetService';
import {
  importTransactionsBatch,
} from '../services/importService';
import {
  inspectPendingLocalMigration,
  LocalDataSnapshot,
  migrateLocalDataToSupabase,
  MigrationExecutionResult,
  skipLocalMigration,
} from '../services/localMigrationService';
import {
  profileToUserSettings,
  syncProfileWithAuthUser,
  updateCurrentProfile,
} from '../services/profileService';
import {
  addTransaction as addTransactionInDb,
  addTransactionsBatch as addTransactionsBatchInDb,
  BatchTransactionInput,
  deleteAllTransactions as deleteAllTransactionsInDb,
  deleteTransaction as deleteTransactionInDb,
  deleteTransactionsBySource as deleteTransactionsBySourceInDb,
  fetchExistingExternalReferences,
  fetchTransactions,
  updateTransaction as updateTransactionInDb,
} from '../services/transactionService';
import {
  AppearanceTheme,
  Budget,
  PageId,
  Transaction,
  UserSettings,
} from '../types/finance';
import { isDuplicateTransaction } from '../utils/dateAndAmount';
import { createDemoBudgets, createDemoTransactions } from '../utils/demoData';
import { generateId } from '../utils/formatters';
import { useAuth } from './AuthContext';

const THEME_PREF_KEY = 'spendsense_theme_pref';
const AVAILABLE_THEMES: AppearanceTheme[] = [
  'light', 'dark', 'ocean', 'ruby', 'purple', 'amber', 'teal',
];

function readThemePreference(): AppearanceTheme {
  try {
    if (typeof window === 'undefined') return 'light';
    const raw = window.localStorage.getItem(THEME_PREF_KEY);
    if (raw && AVAILABLE_THEMES.includes(raw as AppearanceTheme)) {
      return raw as AppearanceTheme;
    }
  } catch {
    // Ignore storage access issues
  }
  return 'light';
}

function saveThemePreference(theme: AppearanceTheme): void {
  try {
    window.localStorage.setItem(THEME_PREF_KEY, theme);
  } catch {
    // Ignore storage access issues
  }
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface BatchImportMeta {
  source: 'CSV' | 'SMS';
  filename: string | null;
  rowsDetected: number;
  rowsSkipped: number;
}

interface FinanceContextValue {
  transactions: Transaction[];
  budgets: Budget[];
  settings: UserSettings;
  selectedMonth: string;
  activePage: PageId;
  globalSearchQuery: string;
  hasDemoData: boolean;
  pendingMigration: LocalDataSnapshot | null;
  loading: boolean;
  mutating: boolean;
  dataError: string | null;
  toasts: ToastMessage[];
  setSelectedMonth: (month: string) => void;
  setActivePage: (page: PageId) => void;
  setGlobalSearchQuery: (query: string) => void;
  refreshData: () => Promise<void>;
  runLocalMigration: (
    includeDemo: boolean
  ) => Promise<MigrationExecutionResult | null>;
  dismissLocalMigration: () => void;
  addTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Promise<Transaction | null>;
  addTransactionsBatch: (
    txs: Array<Omit<Transaction, 'id' | 'createdAt'> | Transaction>,
    importMeta?: BatchImportMeta
  ) => Promise<Transaction[] | null>;
  updateTransaction: (
    id: string,
    updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>
  ) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;
  upsertBudget: (input: {
    id?: string;
    category: Budget['category'];
    monthlyLimit: number;
    month: string;
  }) => Promise<boolean>;
  deleteBudget: (id: string) => Promise<boolean>;
  copyBudgetsFromPreviousMonth: (
    fromMonth: string,
    toMonth: string
  ) => Promise<number | null>;
  updateSettings: (updates: Partial<UserSettings>) => Promise<boolean>;
  setTheme: (theme: AppearanceTheme) => void;
  toggleTheme: () => void;
  loadDemoData: () => Promise<boolean>;
  clearDemoData: () => Promise<boolean>;
  clearAllData: () => Promise<boolean>;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, displayName: authDisplayName, email: authEmail, refreshProfile } =
    useAuth();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categoryLookup, setCategoryLookup] = useState<CategoryLookup>(() =>
    createCategoryLookup([])
  );
  const [theme, setTheme] = useState<AppearanceTheme>(() =>
    readThemePreference()
  );
  const [settingsState, setSettingsState] = useState<UserSettings>(() => ({
    displayName: authDisplayName || 'User',
    email: authEmail,
    currency: 'INR',
    monthlyBudgetPreference: 25000,
    theme: readThemePreference(),
  }));

  const [loading, setLoading] = useState<boolean>(true);
  const [pendingMigration, setPendingMigration] =
    useState<LocalDataSnapshot | null>(null);
  const [pendingMutations, setPendingMutations] = useState<number>(0);
  const [dataError, setDataError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    format(new Date(), 'yyyy-MM')
  );
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const lookupRef = useRef<CategoryLookup>(categoryLookup);
  lookupRef.current = categoryLookup;
  const loadSeqRef = useRef(0);

  const settings = useMemo<UserSettings>(
    () => ({
      ...settingsState,
      displayName: authDisplayName || settingsState.displayName || 'User',
      email: authEmail || settingsState.email,
      theme,
    }),
    [settingsState, authDisplayName, authEmail, theme]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const loadAllUserData = useCallback(async () => {
    const seq = ++loadSeqRef.current;

    if (!user) {
      setTransactions([]);
      setBudgets([]);
      setCategoryLookup(createCategoryLookup([]));
      setPendingMigration(null);
      setGlobalSearchQuery('');
      setDataError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError(null);

    try {
      const [dbCategories, dbProfile] = await Promise.all([
        fetchCategories(),
        syncProfileWithAuthUser(user),
      ]);

      if (seq !== loadSeqRef.current) return;

      const lookup = createCategoryLookup(dbCategories);
      lookupRef.current = lookup;
      setCategoryLookup(lookup);

      const [dbTransactions, dbBudgets] = await Promise.all([
        fetchTransactions(lookup),
        fetchBudgets(lookup),
      ]);

      if (seq !== loadSeqRef.current) return;

      setTransactions(dbTransactions);
      setBudgets(dbBudgets);
      setSettingsState(profileToUserSettings(dbProfile, user, theme));
      setPendingMigration(inspectPendingLocalMigration(user.id));
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      const message = getErrorMessage(
        err,
        'Unable to load your financial records from Supabase.'
      );
      setDataError(message);
      showToast(message, 'error');
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [user, theme, showToast]);

  useEffect(() => {
    void loadAllUserData();
    // Load whenever authenticated user ID changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const runMutation = useCallback(
    async <T,>(fn: () => Promise<T>, fallbackError: string): Promise<T | null> => {
      setPendingMutations((c) => c + 1);
      try {
        return await fn();
      } catch (err) {
        showToast(getErrorMessage(err, fallbackError), 'error');
        return null;
      } finally {
        setPendingMutations((c) => Math.max(0, c - 1));
      }
    },
    [showToast]
  );

  const addTransaction = useCallback(
    async (
      txInput: Omit<Transaction, 'id' | 'createdAt'>
    ): Promise<Transaction | null> => {
      return runMutation(async () => {
        const created = await addTransactionInDb(txInput, lookupRef.current);
        setTransactions((prev) => [created, ...prev]);
        return created;
      }, 'Failed to save transaction.');
    },
    [runMutation]
  );

  const addTransactionsBatch = useCallback(
    async (
      txs: Array<Omit<Transaction, 'id' | 'createdAt'> | Transaction>,
      importMeta?: BatchImportMeta
    ): Promise<Transaction[] | null> => {
      if (txs.length === 0) return [];

      return runMutation(async () => {
        const inputs = txs.map((tx) => ({
          title: tx.title,
          amount: tx.amount,
          date: tx.date,
          type: tx.type,
          category: tx.category,
          paymentMethod: tx.paymentMethod,
          description: tx.description,
          source: tx.source,
          categorizationMethod: tx.categorizationMethod,
        }));

        let persisted: Transaction[];
        if (importMeta) {
          const result = await importTransactionsBatch({
            source: importMeta.source,
            filename: importMeta.filename,
            rowsDetected: importMeta.rowsDetected,
            rowsSkipped: importMeta.rowsSkipped,
            transactions: inputs,
            lookup: lookupRef.current,
          });
          persisted = result.transactions;
        } else {
          persisted = await addTransactionsBatchInDb(inputs, lookupRef.current);
        }

        setTransactions((prev) => [...persisted, ...prev]);
        return persisted;
      }, 'Failed to import transactions.');
    },
    [runMutation]
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>
    ): Promise<boolean> => {
      const existing = transactions.find((t) => t.id === id);
      if (!existing) {
        showToast('Transaction not found.', 'error');
        return false;
      }

      const result = await runMutation(async () => {
        const updated = await updateTransactionInDb(
          id,
          updates,
          existing.type,
          lookupRef.current
        );
        setTransactions((prev) =>
          prev.map((tx) => (tx.id === id ? updated : tx))
        );
        return true;
      }, 'Failed to update transaction.');

      return result === true;
    },
    [transactions, runMutation, showToast]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await runMutation(async () => {
        await deleteTransactionInDb(id);
        setTransactions((prev) => prev.filter((tx) => tx.id !== id));
        return true;
      }, 'Failed to delete transaction.');

      return result === true;
    },
    [runMutation]
  );

  const upsertBudget = useCallback(
    async (input: {
      id?: string;
      category: Budget['category'];
      monthlyLimit: number;
      month: string;
    }): Promise<boolean> => {
      const result = await runMutation(async () => {
        const saved = await upsertBudgetInDb(input, lookupRef.current);
        setBudgets((prev) => {
          const idx = prev.findIndex(
            (b) =>
              b.id === saved.id ||
              (b.month === saved.month && b.category === saved.category)
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = saved;
            return next;
          }
          return [...prev, saved];
        });
        return true;
      }, 'Failed to save budget.');

      return result === true;
    },
    [runMutation]
  );

  const deleteBudget = useCallback(
    async (id: string): Promise<boolean> => {
      const result = await runMutation(async () => {
        await deleteBudgetInDb(id);
        setBudgets((prev) => prev.filter((b) => b.id !== id));
        return true;
      }, 'Failed to delete budget.');

      return result === true;
    },
    [runMutation]
  );

  const copyBudgetsFromPreviousMonth = useCallback(
    async (fromMonth: string, toMonth: string): Promise<number | null> => {
      return runMutation(async () => {
        const copied = await copyBudgetsInDb(
          fromMonth,
          toMonth,
          lookupRef.current
        );
        if (copied.length > 0) {
          setBudgets((prev) => [...prev, ...copied]);
        }
        return copied.length;
      }, 'Failed to copy budgets from previous month.');
    },
    [runMutation]
  );

  const updateSettings = useCallback(
    async (updates: Partial<UserSettings>): Promise<boolean> => {
      if (updates.theme !== undefined) {
        setTheme(updates.theme);
      }

      const needsProfileUpdate =
        updates.displayName !== undefined ||
        updates.monthlyBudgetPreference !== undefined ||
        updates.currency !== undefined;

      if (!needsProfileUpdate) {
        return true;
      }

      const result = await runMutation(async () => {
        const updatedProfile = await updateCurrentProfile({
          fullName: updates.displayName,
          monthlyBudget: updates.monthlyBudgetPreference,
          currencyCode: updates.currency,
        });
        if (user) {
          setSettingsState(profileToUserSettings(updatedProfile, user, theme));
        }
        await refreshProfile();
        return true;
      }, 'Failed to update profile settings.');

      return result === true;
    },
    [runMutation, user, theme, refreshProfile]
  );

  const updateTheme = useCallback((nextTheme: AppearanceTheme) => {
    setTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const loadDemoData = useCallback(async (): Promise<boolean> => {
    const result = await runMutation(async () => {
      const currentMonth = format(new Date(), 'yyyy-MM');
      const demoTxs = createDemoTransactions();
      const demoBudgets = createDemoBudgets(currentMonth);

      const demoCandidates: BatchTransactionInput[] = demoTxs.map(
        (tx, idx) => {
          const slug = tx.title
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '_')
            .slice(0, 20);
          return {
            title: tx.title,
            amount: tx.amount,
            date: tx.date,
            type: tx.type,
            category: tx.category,
            paymentMethod: tx.paymentMethod,
            description: tx.description,
            source: tx.source,
            categorizationMethod: tx.categorizationMethod,
            externalReference: `demo:${tx.date}:${idx}:${slug}`,
          };
        }
      );

      const candidateRefs = demoCandidates
        .map((c) => c.externalReference)
        .filter((r): r is string => Boolean(r));
      const existingRefs = await fetchExistingExternalReferences(candidateRefs);

      const nonDuplicateDemo = demoCandidates.filter((candidate) => {
        if (
          candidate.externalReference &&
          existingRefs.has(candidate.externalReference)
        ) {
          return false;
        }
        return !isDuplicateTransaction(candidate, transactions);
      });

      const insertedDemoTxs =
        nonDuplicateDemo.length > 0
          ? await addTransactionsBatchInDb(nonDuplicateDemo, lookupRef.current)
          : [];

      const existingCurrentCats = new Set(
        budgets
          .filter((b) => b.month === currentMonth)
          .map((b) => b.category)
      );

      const createdBudgets: Budget[] = [];
      for (const dbItem of demoBudgets) {
        if (!existingCurrentCats.has(dbItem.category)) {
          const saved = await upsertBudgetInDb(
            {
              category: dbItem.category,
              monthlyLimit: dbItem.monthlyLimit,
              month: currentMonth,
            },
            lookupRef.current
          );
          createdBudgets.push(saved);
        }
      }

      // Only set default profile monthly_budget if user had no Overall budget and still uses default preference
      if (
        !existingCurrentCats.has('Overall') &&
        settingsState.monthlyBudgetPreference === 25000 &&
        user
      ) {
        const updatedProfile = await updateCurrentProfile({
          monthlyBudget: 25000,
        });
        setSettingsState(profileToUserSettings(updatedProfile, user, theme));
      }

      if (insertedDemoTxs.length > 0) {
        setTransactions((prev) => [...insertedDemoTxs, ...prev]);
      }
      if (createdBudgets.length > 0) {
        setBudgets((prev) => [...prev, ...createdBudgets]);
      }
      return true;
    }, 'Failed to load demo data.');

    return result === true;
  }, [
    runMutation,
    transactions,
    budgets,
    settingsState.monthlyBudgetPreference,
    user,
    theme,
  ]);

  const runLocalMigration = useCallback(
    async (includeDemo: boolean): Promise<MigrationExecutionResult | null> => {
      if (!user || !pendingMigration) return null;

      return runMutation(async () => {
        const res = await migrateLocalDataToSupabase({
          userId: user.id,
          snapshot: pendingMigration,
          includeDemo,
          lookup: lookupRef.current,
        });
        setPendingMigration(null);
        await loadAllUserData();
        return res;
      }, 'Failed to migrate LocalStorage data.');
    },
    [user, pendingMigration, runMutation, loadAllUserData]
  );

  const dismissLocalMigration = useCallback(() => {
    if (!user) return;
    skipLocalMigration(user.id);
    setPendingMigration(null);
  }, [user]);

  const clearDemoData = useCallback(async (): Promise<boolean> => {
    const result = await runMutation(async () => {
      await deleteTransactionsBySourceInDb('demo');
      setTransactions((prev) => prev.filter((t) => t.source !== 'demo'));
      return true;
    }, 'Failed to remove demo records.');

    return result === true;
  }, [runMutation]);

  const clearAllData = useCallback(async (): Promise<boolean> => {
    const result = await runMutation(async () => {
      await Promise.all([deleteAllTransactionsInDb(), deleteAllBudgetsInDb()]);
      setTransactions([]);
      setBudgets([]);
      return true;
    }, 'Failed to clear application data.');

    return result === true;
  }, [runMutation]);

  const hasDemoData = useMemo(
    () => transactions.some((t) => t.source === 'demo'),
    [transactions]
  );

  const value: FinanceContextValue = {
    transactions,
    budgets,
    settings,
    selectedMonth,
    activePage,
    globalSearchQuery,
    hasDemoData,
    pendingMigration,
    loading,
    mutating: pendingMutations > 0,
    dataError,
    toasts,
    setSelectedMonth,
    setActivePage,
    setGlobalSearchQuery,
    refreshData: loadAllUserData,
    runLocalMigration,
    dismissLocalMigration,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    copyBudgetsFromPreviousMonth,
    updateSettings,
    setTheme: updateTheme,
    toggleTheme,
    loadDemoData,
    clearDemoData,
    clearAllData,
    showToast,
    dismissToast,
  };

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
