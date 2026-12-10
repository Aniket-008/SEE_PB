import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Budget,
  PageId,
  Transaction,
  UserSettings,
} from '../types/finance';
import { createDemoBudgets, createDemoTransactions } from '../utils/demoData';
import { generateId } from '../utils/formatters';

const STORAGE_KEYS = {
  TRANSACTIONS: 'spendsense_transactions_v1',
  BUDGETS: 'spendsense_budgets_v1',
  SETTINGS: 'spendsense_settings_v1',
  INITIALIZED: 'spendsense_initialized_v1',
} as const;

const DEFAULT_SETTINGS: UserSettings = {
  displayName: 'Aarav Sharma',
  currency: 'INR',
  monthlyBudgetPreference: 18000,
};

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

interface FinanceContextValue {
  transactions: Transaction[];
  budgets: Budget[];
  settings: UserSettings;
  selectedMonth: string;
  activePage: PageId;
  hasDemoData: boolean;
  toasts: ToastMessage[];
  setSelectedMonth: (month: string) => void;
  setActivePage: (page: PageId) => void;
  addTransaction: (
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) => Transaction;
  addTransactionsBatch: (txs: Transaction[]) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  upsertBudget: (input: {
    id?: string;
    category: Budget['category'];
    monthlyLimit: number;
    month: string;
  }) => void;
  deleteBudget: (id: string) => void;
  copyBudgetsFromPreviousMonth: (fromMonth: string, toMonth: string) => number;
  updateSettings: (updates: Partial<UserSettings>) => void;
  loadDemoData: () => void;
  clearDemoData: () => void;
  clearAllData: () => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getInitialState(): {
  transactions: Transaction[];
  budgets: Budget[];
  settings: UserSettings;
} {
  const currentMonth = format(new Date(), 'yyyy-MM');
  const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);

  if (!initialized) {
    const demoTransactions = createDemoTransactions();
    const demoBudgets = createDemoBudgets(currentMonth);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(demoTransactions));
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(demoBudgets));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
    return {
      transactions: demoTransactions,
      budgets: demoBudgets,
      settings: DEFAULT_SETTINGS,
    };
  }

  return {
    transactions: readStorage<Transaction[]>(STORAGE_KEYS.TRANSACTIONS, []),
    budgets: readStorage<Budget[]>(STORAGE_KEYS.BUDGETS, []),
    settings: {
      ...DEFAULT_SETTINGS,
      ...readStorage<Partial<UserSettings>>(STORAGE_KEYS.SETTINGS, {}),
    },
  };
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initial = useMemo(() => getInitialState(), []);
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [budgets, setBudgets] = useState<Budget[]>(initial.budgets);
  const [settings, setSettings] = useState<UserSettings>(initial.settings);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    format(new Date(), 'yyyy-MM')
  );
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [budgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [settings]);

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

  const addTransaction = useCallback(
    (txInput: Omit<Transaction, 'id' | 'createdAt'>): Transaction => {
      const created: Transaction = {
        ...txInput,
        id: generateId('tx'),
        createdAt: new Date().toISOString(),
      };
      setTransactions((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const addTransactionsBatch = useCallback((txs: Transaction[]) => {
    if (txs.length === 0) return;
    setTransactions((prev) => [...txs, ...prev]);
  }, []);

  const updateTransaction = useCallback(
    (id: string, updates: Partial<Transaction>) => {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === id ? { ...tx, ...updates } : tx))
      );
    },
    []
  );

  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  }, []);

  const upsertBudget = useCallback(
    (input: {
      id?: string;
      category: Budget['category'];
      monthlyLimit: number;
      month: string;
    }) => {
      setBudgets((prev) => {
        const existingIndex = prev.findIndex(
          (b) =>
            (input.id && b.id === input.id) ||
            (b.month === input.month && b.category === input.category)
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            category: input.category,
            monthlyLimit: input.monthlyLimit,
            month: input.month,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: generateId('bdg'),
            category: input.category,
            monthlyLimit: input.monthlyLimit,
            month: input.month,
          },
        ];
      });
    },
    []
  );

  const deleteBudget = useCallback((id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const copyBudgetsFromPreviousMonth = useCallback(
    (fromMonth: string, toMonth: string): number => {
      let copiedCount = 0;
      setBudgets((prev) => {
        const source = prev.filter((b) => b.month === fromMonth);
        if (source.length === 0) return prev;
        const existingCats = new Set(
          prev.filter((b) => b.month === toMonth).map((b) => b.category)
        );
        const additions: Budget[] = [];
        for (const item of source) {
          if (!existingCats.has(item.category)) {
            additions.push({
              id: generateId('bdg'),
              category: item.category,
              monthlyLimit: item.monthlyLimit,
              month: toMonth,
            });
            copiedCount += 1;
          }
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
      return copiedCount;
    },
    []
  );

  const updateSettings = useCallback((updates: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  const loadDemoData = useCallback(() => {
    const currentMonth = format(new Date(), 'yyyy-MM');
    const demoTxs = createDemoTransactions();
    const demoBudgets = createDemoBudgets(currentMonth);

    setTransactions((prev) => {
      const nonDemo = prev.filter((t) => t.source !== 'demo');
      return [...demoTxs, ...nonDemo];
    });
    setBudgets((prev) => {
      const otherMonths = prev.filter((b) => b.month !== currentMonth);
      const existingCurrentCats = new Set(
        prev.filter((b) => b.month === currentMonth).map((b) => b.category)
      );
      const mergedCurrent = [
        ...prev.filter((b) => b.month === currentMonth),
        ...demoBudgets.filter((db) => !existingCurrentCats.has(db.category)),
      ];
      return [...otherMonths, ...mergedCurrent];
    });
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }, []);

  const clearDemoData = useCallback(() => {
    setTransactions((prev) => prev.filter((t) => t.source !== 'demo'));
  }, []);

  const clearAllData = useCallback(() => {
    setTransactions([]);
    setBudgets([]);
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }, []);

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
    hasDemoData,
    toasts,
    setSelectedMonth,
    setActivePage,
    addTransaction,
    addTransactionsBatch,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    copyBudgetsFromPreviousMonth,
    updateSettings,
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
