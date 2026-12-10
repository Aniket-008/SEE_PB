import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit2,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MonthSelector } from '../components/MonthSelector';
import { useFinance } from '../context/FinanceContext';
import { Budget, EXPENSE_CATEGORIES } from '../types/finance';
import {
  getBudgetProgressList,
  getPreviousMonthKey,
} from '../utils/analytics';
import { formatINR, formatMonthLabel } from '../utils/formatters';

export const BudgetsPage: React.FC = () => {
  const {
    transactions,
    budgets,
    selectedMonth,
    setSelectedMonth,
    upsertBudget,
    deleteBudget,
    copyBudgetsFromPreviousMonth,
    updateSettings,
    showToast,
  } = useFinance();

  const [category, setCategory] = useState<Budget['category']>('Food & Dining');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);

  const progressList = useMemo(
    () => getBudgetProgressList(transactions, budgets, selectedMonth),
    [transactions, budgets, selectedMonth]
  );

  const prevMonthKey = useMemo(
    () => getPreviousMonthKey(selectedMonth),
    [selectedMonth]
  );

  const prevMonthHasBudgets = useMemo(
    () => budgets.some((b) => b.month === prevMonthKey),
    [budgets, prevMonthKey]
  );

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(monthlyLimit);
    if (!monthlyLimit || Number.isNaN(num) || num <= 0) {
      setFormError('Please enter a valid monthly budget greater than ₹0.');
      return;
    }

    const rounded = Math.round(num * 100) / 100;
    upsertBudget({
      id: editingBudgetId || undefined,
      category,
      monthlyLimit: rounded,
      month: selectedMonth,
    });

    if (category === 'Overall') {
      updateSettings({ monthlyBudgetPreference: rounded });
    }

    showToast(
      `${editingBudgetId ? 'Updated' : 'Saved'} ${category === 'Overall' ? 'Monthly Overall' : category} budget (${formatINR(rounded)})`,
      'success'
    );

    setEditingBudgetId(null);
    setMonthlyLimit('');
    setFormError('');
  };

  const handleStartEdit = (b: Budget) => {
    setEditingBudgetId(b.id);
    setCategory(b.category);
    setMonthlyLimit(String(b.monthlyLimit));
    setFormError('');
  };

  const handleCancelEdit = () => {
    setEditingBudgetId(null);
    setMonthlyLimit('');
    setFormError('');
  };

  const handleCopyPrevious = () => {
    const count = copyBudgetsFromPreviousMonth(prevMonthKey, selectedMonth);
    if (count > 0) {
      showToast(
        `Copied ${count} budget${count > 1 ? 's' : ''} from ${formatMonthLabel(prevMonthKey)}`,
        'success'
      );
    } else {
      showToast('All previous month budgets already exist for this month.', 'info');
    }
  };

  const totalCategoryAllocated = useMemo(
    () =>
      progressList
        .filter((p) => p.budget.category !== 'Overall')
        .reduce((sum, p) => sum + p.budget.monthlyLimit, 0),
    [progressList]
  );

  const overallBudgetItem = progressList.find(
    (p) => p.budget.category === 'Overall'
  );

  return (
    <div className="space-y-6">
      {/* Header & Month Picker */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Monthly Budgets — {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-xs text-slate-500">
            Set overall and category limits. Alerts trigger automatically at 80% and 100%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {prevMonthHasBudgets && (
            <button
              type="button"
              onClick={handleCopyPrevious}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5 text-emerald-600" />
              Copy from {formatMonthLabel(prevMonthKey, true)}
            </button>
          )}
          <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
        </div>
      </div>

      {/* Add / Edit Budget Form */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">
          {editingBudgetId ? 'Edit Budget Limit' : 'Set Monthly or Category Budget'}
        </h3>
        <form
          onSubmit={handleSaveBudget}
          className="mt-4 grid grid-cols-1 items-end gap-4 sm:grid-cols-12"
          noValidate
        >
          <div className="sm:col-span-5">
            <label
              htmlFor="budget-category"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Budget Target
            </label>
            <select
              id="budget-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Budget['category'])}
              disabled={Boolean(editingBudgetId)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="Overall">Monthly Overall Budget</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="budget-limit"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Monthly Limit (₹)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-slate-500">
                ₹
              </span>
              <input
                id="budget-limit"
                type="number"
                min="1"
                step="1"
                value={monthlyLimit}
                onChange={(e) => {
                  setMonthlyLimit(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g., 2000"
                className="w-full rounded-xl border border-slate-200 py-2.5 pr-3.5 pl-8 text-sm font-medium tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:col-span-3">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              {editingBudgetId ? 'Update' : 'Save Budget'}
            </button>
            {editingBudgetId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {formError && (
          <p className="mt-2 text-xs font-medium text-red-600">{formError}</p>
        )}

        {overallBudgetItem && totalCategoryAllocated > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Total allocated across category budgets:{' '}
            <strong className="text-slate-800 tabular-nums">
              {formatINR(totalCategoryAllocated)}
            </strong>{' '}
            (Monthly Overall target:{' '}
            <strong className="text-slate-800 tabular-nums">
              {formatINR(overallBudgetItem.budget.monthlyLimit)}
            </strong>
            )
          </p>
        )}
      </div>

      {/* Budgets List */}
      {progressList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No budgets set for {formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Use the form above to add a monthly overall budget or category limits like Food & Dining (₹4,000).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {progressList.map((item) => {
            const isOverall = item.budget.category === 'Overall';
            const isExceeded = item.status === 'exceeded';
            const isWarning = item.status === 'warning';
            const barColor = isExceeded
              ? 'bg-red-500'
              : isWarning
              ? 'bg-amber-500'
              : 'bg-emerald-500';
            const clampedWidth = Math.min(100, Math.max(0, item.percentage));

            return (
              <div
                key={item.budget.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${
                  isExceeded
                    ? 'border-red-200'
                    : isWarning
                    ? 'border-amber-200'
                    : isOverall
                    ? 'border-emerald-200'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-semibold text-slate-900">
                        {isOverall ? 'Monthly Overall Budget' : item.budget.category}
                      </h4>
                      {isOverall && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Overall
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Limit: {formatINR(item.budget.monthlyLimit)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item.budget)}
                      aria-label={`Edit ${item.budget.category} budget`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(item.budget)}
                      aria-label={`Delete ${item.budget.category} budget`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 tabular-nums">
                      Spent: <strong className="text-slate-900">{formatINR(item.spent)}</strong>
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        isExceeded
                          ? 'text-red-600'
                          : isWarning
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${clampedWidth}%` }}
                    />
                  </div>
                </div>

                {/* Status Footer */}
                <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                  {isExceeded ? (
                    <div className="flex items-center gap-1.5 font-semibold text-red-600">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Budget exceeded by {formatINR(Math.abs(item.remaining))}
                      </span>
                    </div>
                  ) : isWarning ? (
                    <div className="flex items-center gap-1.5 font-semibold text-amber-600">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Warning: {formatINR(item.remaining)} remaining
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Normal: {formatINR(item.remaining)} remaining
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingBudget)}
        title="Delete budget?"
        description={
          deletingBudget
            ? `Remove the ${deletingBudget.category === 'Overall' ? 'Monthly Overall' : deletingBudget.category} budget limit (${formatINR(deletingBudget.monthlyLimit)}) for ${formatMonthLabel(selectedMonth)}?`
            : ''
        }
        confirmLabel="Delete Budget"
        onConfirm={() => {
          if (deletingBudget) {
            deleteBudget(deletingBudget.id);
            showToast(`Deleted ${deletingBudget.category} budget.`, 'info');
            setDeletingBudget(null);
          }
        }}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
};
