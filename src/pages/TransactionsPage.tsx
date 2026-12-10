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
import { CategoryIcon, getCategoryIconPalette } from '../components/CategoryIcon';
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
  const {
    transactions,
    globalSearchQuery,
    setGlobalSearchQuery,
    updateTransaction,
    deleteTransaction,
    showToast,
  } = useFinance();

  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const allCategoryOptions: TransactionCategory[] = useMemo(
    () => [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Uncategorized'],
    []
  );

  const filteredTransactions = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();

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
          const matchesMethod = tx.paymentMethod.toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesCategory && !matchesMethod)
            return false;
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
    globalSearchQuery,
    filterType,
    filterCategory,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
  ]);

  const hasActiveFilters =
    globalSearchQuery.trim() !== '' ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setGlobalSearchQuery('');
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

  const handleInlineCategoryChange = async (
    tx: Transaction,
    nextCategory: TransactionCategory
  ) => {
    setUpdatingId(tx.id);
    const ok = await updateTransaction(tx.id, {
      category: nextCategory,
      categorizationMethod: 'manual',
    });
    setUpdatingId(null);
    if (ok) {
      showToast(`Changed "${tx.title}" category to ${nextCategory}`, 'success');
    }
  };

  const confirmDelete = async () => {
    if (!deletingTx || deleting) return;
    setDeleting(true);
    const ok = await deleteTransaction(deletingTx.id);
    setDeleting(false);
    if (ok) {
      showToast(`Deleted "${deletingTx.title}"`, 'info');
      setDeletingTx(null);
    }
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
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
            Transactions
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
            Search, filter, recategorize, edit, or delete your financial entries.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddTransaction}
          className="inline-flex h-10 items-center gap-1.5 self-start rounded-xl bg-[#00866A] px-4 text-[13px] font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.22)] transition-colors hover:bg-[#079B78]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Transaction</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="ss-card rounded-[20px] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#607080] dark:text-[#8EB0A3]" />
            <input
              type="text"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search merchant, category, or notes..."
              aria-label="Filter transactions by keyword"
              className="w-full rounded-xl border border-[#DCEAE2] bg-[#F7FAF8] py-2.5 pr-3.5 pl-10 text-sm text-[#101D35] outline-none transition-colors focus:border-[#079B78] focus:bg-white focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={filterType}
              onChange={(e) =>
                setFilterType(e.target.value as 'all' | TransactionType)
              }
              aria-label="Filter by transaction type"
              className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2.5 text-sm text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            >
              <option value="all">All Types</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter by category"
              className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2.5 text-sm text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            >
              <option value="all">All Categories</option>
              {allCategoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 md:col-span-4">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Filter from date"
              title="From date"
              className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-xs text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Filter to date"
              title="To date"
              className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3 py-2 text-xs text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF5F0] pt-3 text-xs text-[#607080] dark:border-[#16372F] dark:text-[#8EB0A3]">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Showing{' '}
              <strong className="text-[#101D35] dark:text-white">
                {filteredTransactions.length}
              </strong>{' '}
              of {transactions.length} transactions
            </span>
            <span className="text-[#DCEAE2] dark:text-[#1C4238]">|</span>
            <span>
              Expenses:{' '}
              <strong className="text-[#F04450] tabular-nums">
                {formatINR(filteredTotals.expenses)}
              </strong>
            </span>
            <span>
              Income:{' '}
              <strong className="text-[#049B70] tabular-nums">
                {formatINR(filteredTotals.income)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8F8F1] px-2.5 py-1 font-semibold text-[#00866A] hover:bg-[#DDF5EB] dark:bg-[#123B31] dark:text-[#66E3C2]"
              >
                <X className="h-3 w-3" /> Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSortToggle('date')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                sortField === 'date'
                  ? 'border-[#C2EBDA] bg-[#E8F8F1] text-[#00866A] dark:border-[#1E5446] dark:bg-[#123B31] dark:text-[#66E3C2]'
                  : 'border-[#DCEAE2] bg-white text-[#607080] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#8EB0A3]'
              }`}
            >
              <ArrowDownUp className="h-3 w-3" />
              Date ({sortField === 'date' ? (sortOrder === 'desc' ? 'Newest' : 'Oldest') : 'Sort'})
            </button>
            <button
              type="button"
              onClick={() => handleSortToggle('amount')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                sortField === 'amount'
                  ? 'border-[#C2EBDA] bg-[#E8F8F1] text-[#00866A] dark:border-[#1E5446] dark:bg-[#123B31] dark:text-[#66E3C2]'
                  : 'border-[#DCEAE2] bg-white text-[#607080] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#8EB0A3]'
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
        <div className="ss-card flex flex-col items-center justify-center rounded-[20px] border-dashed px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31]">
            <Wallet className="h-6 w-6" />
          </div>
          <h3 className="font-display mt-4 text-base font-bold text-[#101D35] dark:text-white">
            No transactions yet
          </h3>
          <p className="mt-1 max-w-sm text-sm text-[#607080] dark:text-[#8EB0A3]">
            Start by adding a transaction manually, pasting UPI SMS messages, or importing a CSV bank statement.
          </p>
          <button
            type="button"
            onClick={onOpenAddTransaction}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#079B78]"
          >
            <Plus className="h-4 w-4" /> Add Your First Transaction
          </button>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="ss-card flex flex-col items-center justify-center rounded-[20px] px-6 py-14 text-center">
          <Filter className="h-9 w-9 text-[#B6C1CA]" />
          <h3 className="font-display mt-3 text-base font-bold text-[#101D35] dark:text-white">
            No matching transactions
          </h3>
          <p className="mt-1 text-sm text-[#607080] dark:text-[#8EB0A3]">
            Try adjusting your search term, category, or date range.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-xl border border-[#DCEAE2] px-4 py-2 text-sm font-semibold text-[#23364A] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:text-[#D2E5DD]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="ss-card overflow-hidden rounded-[20px]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EDF5F0] bg-[#F7FAF8] text-[11px] font-bold uppercase tracking-wider text-[#607080] dark:border-[#16372F] dark:bg-[#0B211C] dark:text-[#8EB0A3]">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Merchant / Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF5F0] dark:divide-[#16372F]">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const rowCategoryOptions = isIncome
                    ? [...INCOME_CATEGORIES, 'Uncategorized']
                    : [...EXPENSE_CATEGORIES, 'Uncategorized'];
                  const palette = getCategoryIconPalette(tx.category);

                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-[#F7FAF8] dark:hover:bg-[#112F28]"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                        {formatDateDisplay(tx.date)}
                      </td>

                      <td className="max-w-xs px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${palette.bg} ${palette.text}`}
                          >
                            <CategoryIcon
                              category={tx.category}
                              type={tx.type}
                              className="h-3.5 w-3.5"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-bold text-[#101D35] dark:text-white">
                                {tx.title}
                              </span>
                              {tx.source === 'demo' && (
                                <span className="shrink-0 rounded bg-[#FFF7DC] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#9E6E00]">
                                  Demo
                                </span>
                              )}
                              {(tx.source === 'CSV' || tx.source === 'SMS') && (
                                <span className="shrink-0 rounded bg-[#EAF4FF] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#1565B8]">
                                  {tx.source}
                                </span>
                              )}
                            </div>
                            {tx.description && tx.description !== tx.title && (
                              <p className="mt-0.5 truncate text-xs text-[#607080] dark:text-[#8EB0A3]">
                                {tx.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={tx.category}
                            disabled={updatingId === tx.id}
                            onChange={(e) =>
                              void handleInlineCategoryChange(
                                tx,
                                e.target.value as TransactionCategory
                              )
                            }
                            aria-label={`Change category for ${tx.title}`}
                            className="rounded-lg border border-[#DCEAE2] bg-white px-2 py-1 text-xs font-semibold text-[#23364A] outline-none focus:border-[#079B78] disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-[#607080] dark:text-[#8EB0A3]">
                        {tx.paymentMethod}
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <span
                          className={`text-sm font-extrabold tabular-nums ${
                            isIncome ? 'text-[#049B70]' : 'text-[#F04450]'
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
                            className="rounded-lg p-1.5 text-[#607080] transition-colors hover:bg-[#E8F8F1] hover:text-[#00866A] dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="rounded-lg p-1.5 text-[#607080] transition-colors hover:bg-[#FDECEF] hover:text-[#F04450] dark:text-[#8EB0A3] dark:hover:bg-[#3A171C]"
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
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleting) setDeletingTx(null);
        }}
      />
    </div>
  );
};
