import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Edit2,
  Filter,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { CategoryBadge } from '../components/CategoryBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useFinance } from '../context/FinanceContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { formatDateDisplay, formatINR } from '../utils/formatters';

interface TransactionsPageProps {
  onOpenAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

type SortField = 'date' | 'amount';
type SortOrder = 'desc' | 'asc';

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  onOpenAddTransaction,
  onEditTransaction,
}) => {
  const { transactions, updateTransaction, deleteTransaction, showToast } =
    useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const allCategoryOptions: TransactionCategory[] = useMemo(
    () => [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Uncategorized'],
    []
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions
      .filter((tx) => {
        if (filterType !== 'all' && tx.type !== filterType) return false;
        if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (q) {
          const matchesTitle = tx.title.toLowerCase().includes(q);
          const matchesDesc = tx.description.toLowerCase().includes(q);
          const matchesCategory = tx.category.toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesCategory) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const multiplier = sortOrder === 'asc' ? 1 : -1;
        if (sortField === 'amount') {
          return (a.amount - b.amount) * multiplier;
        }
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp * multiplier;
        return a.createdAt.localeCompare(b.createdAt) * multiplier;
      });
  }, [
    transactions,
    searchQuery,
    filterType,
    filterCategory,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setFilterType('all');
    setFilterCategory('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleSortToggle = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const handleInlineCategoryChange = (
    tx: Transaction,
    nextCategory: TransactionCategory
  ) => {
    updateTransaction(tx.id, {
      category: nextCategory,
      categorizationMethod: 'manual',
    });
    showToast(`Changed "${tx.title}" category to ${nextCategory}`, 'success');
  };

  const confirmDelete = () => {
    if (!deletingTx) return;
    deleteTransaction(deletingTx.id);
    showToast(`Deleted "${deletingTx.title}"`, 'info');
    setDeletingTx(null);
  };

  const filteredTotals = useMemo(() => {
    const expenses = filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const income = filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    return { expenses, income };
  }, [filteredTransactions]);

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search */}
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant or description..."
              aria-label="Search transactions"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {/* Type filter */}
          <div className="md:col-span-2">
            <select
              value={filterType}
              onChange={(e) =>
                setFilterType(e.target.value as 'all' | TransactionType)
              }
              aria-label="Filter by transaction type"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">All Types</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>

          {/* Category filter */}
          <div className="md:col-span-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">All Categories</option>
              {allCategoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Date From / To */}
          <div className="grid grid-cols-2 gap-2 md:col-span-4">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Filter from date"
              title="From date"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Filter to date"
              title="To date"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Showing <strong className="text-slate-800">{filteredTransactions.length}</strong>{' '}
              of {transactions.length} transactions
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Expenses:{' '}
              <strong className="text-slate-800 tabular-nums">
                {formatINR(filteredTotals.expenses)}
              </strong>
            </span>
            <span>
              Income:{' '}
              <strong className="text-emerald-700 tabular-nums">
                {formatINR(filteredTotals.income)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
              >
                <X className="h-3 w-3" /> Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSortToggle('date')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                sortField === 'date'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowDownUp className="h-3 w-3" />
              Date ({sortField === 'date' ? (sortOrder === 'desc' ? 'Newest' : 'Oldest') : 'Sort'})
            </button>
            <button
              type="button"
              onClick={() => handleSortToggle('amount')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                sortField === 'amount'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ArrowDownUp className="h-3 w-3" />
              Amount (
              {sortField === 'amount'
                ? sortOrder === 'desc'
                  ? 'High-Low'
                  : 'Low-High'
                : 'Sort'}
              )
            </button>
          </div>
        </div>
      </div>

      {/* Transactions Table / Empty State */}
      {transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Wallet className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No transactions yet
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Start by adding a transaction manually, pasting UPI SMS messages, or importing a CSV bank statement.
          </p>
          <button
            type="button"
            onClick={onOpenAddTransaction}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Add Your First Transaction
          </button>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Filter className="h-9 w-9 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No matching transactions
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search term, category, or date range.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Merchant / Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const rowCategoryOptions = isIncome
                    ? [...INCOME_CATEGORIES, 'Uncategorized']
                    : [...EXPENSE_CATEGORIES, 'Uncategorized'];

                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-slate-600 tabular-nums">
                        {formatDateDisplay(tx.date)}
                      </td>

                      <td className="max-w-xs px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-slate-900">
                            {tx.title}
                          </span>
                          {tx.source === 'demo' && (
                            <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 ring-1 ring-amber-200/70">
                              Demo
                            </span>
                          )}
                          {(tx.source === 'CSV' || tx.source === 'SMS') && (
                            <span className="shrink-0 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-700 ring-1 ring-sky-200/70">
                              {tx.source}
                            </span>
                          )}
                        </div>
                        {tx.description && tx.description !== tx.title && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {tx.description}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={tx.category}
                              onChange={(e) =>
                                handleInlineCategoryChange(
                                  tx,
                                  e.target.value as TransactionCategory
                                )
                              }
                              aria-label={`Change category for ${tx.title}`}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500"
                            >
                              {rowCategoryOptions.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <CategoryBadge
                              category={tx.category}
                              categorizationMethod={tx.categorizationMethod}
                              showMethod
                            />
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-slate-600">
                        {tx.paymentMethod}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            isIncome ? 'text-emerald-600' : 'text-slate-900'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatINR(tx.amount)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.title}`}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete transaction?"
        description={
          deletingTx
            ? `Are you sure you want to delete "${deletingTx.title}" (${formatINR(deletingTx.amount)})? All dashboard totals and budgets will update immediately.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};
