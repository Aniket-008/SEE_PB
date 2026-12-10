import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { CategoryIcon, getCategoryIconPalette } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MonthSelector } from '../components/MonthSelector';
import { useFinance } from '../context/FinanceContext';
import { Budget, EXPENSE_CATEGORIES } from '../types/finance';
import {
  getBudgetProgressList,
  getPreviousMonthKey,
  getSmartAlerts,
} from '../utils/analytics';
import { formatINR, formatMonthLabel } from '../utils/formatters';

export const BudgetsPage: React.FC = () => {
  const {
    transactions,
    budgets,
    settings,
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
  const [savingBudget, setSavingBudget] = useState(false);
  const [copyingBudgets, setCopyingBudgets] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const progressList = useMemo(
    () => getBudgetProgressList(transactions, budgets, selectedMonth),
    [transactions, budgets, selectedMonth]
  );

  const smartAlerts = useMemo(
    () =>
      getSmartAlerts(
        transactions,
        budgets,
        selectedMonth,
        settings.monthlyBudgetPreference
      ),
    [transactions, budgets, selectedMonth, settings.monthlyBudgetPreference]
  );

  const prevMonthKey = useMemo(
    () => getPreviousMonthKey(selectedMonth),
    [selectedMonth]
  );

  const prevMonthHasBudgets = useMemo(
    () => budgets.some((b) => b.month === prevMonthKey),
    [budgets, prevMonthKey]
  );

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBudget) return;
    const num = parseFloat(monthlyLimit);
    if (!monthlyLimit || Number.isNaN(num) || num <= 0) {
      setFormError('Please enter a valid monthly budget greater than ₹0.');
      return;
    }

    const rounded = Math.round(num * 100) / 100;
    setSavingBudget(true);
    const ok = await upsertBudget({
      id: editingBudgetId || undefined,
      category,
      monthlyLimit: rounded,
      month: selectedMonth,
    });

    if (ok && category === 'Overall') {
      await updateSettings({ monthlyBudgetPreference: rounded });
    }
    setSavingBudget(false);

    if (ok) {
      showToast(
        `${editingBudgetId ? 'Updated' : 'Saved'} ${category === 'Overall' ? 'Monthly Overall' : category} budget (${formatINR(rounded)})`,
        'success'
      );
      setEditingBudgetId(null);
      setMonthlyLimit('');
      setFormError('');
    }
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

  const handleCopyPrevious = async () => {
    if (copyingBudgets) return;
    setCopyingBudgets(true);
    const count = await copyBudgetsFromPreviousMonth(prevMonthKey, selectedMonth);
    setCopyingBudgets(false);
    if (count === null) return;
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

  const categoryBudgetItems = progressList.filter(
    (p) => p.budget.category !== 'Overall'
  );

  return (
    <div className="space-y-5">
      {/* Header & Month Picker */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
            Monthly Budgets
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
            Set overall and category limits for {formatMonthLabel(selectedMonth)}. Alerts trigger at 80% and 100%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {prevMonthHasBudgets && (
            <button
              type="button"
              disabled={copyingBudgets}
              onClick={() => void handleCopyPrevious()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCEAE2] bg-white px-3.5 text-xs font-semibold text-[#23364A] shadow-2xs transition-colors hover:bg-[#E8F8F1] disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD]"
            >
              {copyingBudgets ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00866A] dark:text-[#13A984]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#00866A] dark:text-[#13A984]" />
              )}
              {copyingBudgets
                ? 'Copying...'
                : `Copy from ${formatMonthLabel(prevMonthKey, true)}`}
            </button>
          )}
          <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
        </div>
      </div>

      {/* Overspending Alerts */}
      {smartAlerts.length > 0 && (
        <div className="space-y-2.5">
          {smartAlerts.map((alert) => {
            const isDanger = alert.severity === 'danger';
            return (
              <div
                key={alert.id}
                role="alert"
                className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  isDanger
                    ? 'border-[#FACCD2] bg-[#FDECEF]/80 text-[#911C26] dark:border-[#5C2229] dark:bg-[#3A171C]/70 dark:text-[#FFB3B9]'
                    : 'border-[#FFE0B5] bg-[#FFF4E5]/80 text-[#8B4D00] dark:border-[#5C4118] dark:bg-[#3A2810]/70 dark:text-[#FFD685]'
                }`}
              >
                {isDanger ? (
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F04450]" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FFA32A]" />
                )}
                <div>
                  <p className="text-sm font-bold">{alert.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                    {alert.message}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Overall Monthly Budget Highlight Card */}
      {overallBudgetItem && (
        <section className="ss-card rounded-[20px] border-[#C2EBDA] p-5 dark:border-[#1E5446]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]">
                <CategoryIcon category="Overall" className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                    Overall Monthly Budget
                  </h2>
                  <span className="rounded-full bg-[#E8F8F1] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]">
                    Master Target
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                  Spent {formatINR(overallBudgetItem.spent)} of{' '}
                  {formatINR(overallBudgetItem.budget.monthlyLimit)} • Remaining:{' '}
                  <strong
                    className={
                      overallBudgetItem.remaining < 0
                        ? 'text-[#F04450]'
                        : 'text-[#049B70]'
                    }
                  >
                    {formatINR(overallBudgetItem.remaining)}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-lg font-extrabold tabular-nums ${
                  overallBudgetItem.status === 'exceeded'
                    ? 'text-[#F04450]'
                    : overallBudgetItem.status === 'warning'
                    ? 'text-[#FFA32A]'
                    : 'text-[#049B70]'
                }`}
              >
                {overallBudgetItem.percentage.toFixed(1)}%
              </span>
              <button
                type="button"
                onClick={() => handleStartEdit(overallBudgetItem.budget)}
                aria-label="Edit Overall budget"
                className="rounded-lg p-1.5 text-[#607080] hover:bg-[#E8F8F1] hover:text-[#00866A] dark:text-[#8EB0A3]"
              >
                <Edit2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#EDF5F0] dark:bg-[#16372F]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                overallBudgetItem.status === 'exceeded'
                  ? 'bg-[#F04450]'
                  : overallBudgetItem.status === 'warning'
                  ? 'bg-[#FFA32A]'
                  : 'bg-[#079B78]'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, overallBudgetItem.percentage))}%`,
              }}
            />
          </div>
        </section>
      )}

      {/* Add / Edit Budget Form */}
      <div className="ss-card rounded-[20px] p-5">
        <h3 className="font-display text-sm font-bold text-[#101D35] dark:text-white">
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
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]"
            >
              Budget Target
            </label>
            <select
              id="budget-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Budget['category'])}
              disabled={Boolean(editingBudgetId)}
              className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] disabled:bg-[#F3F8F5] disabled:text-[#607080] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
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
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]"
            >
              Monthly Limit (₹)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-[#607080]">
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
                placeholder="e.g., 5000"
                className="w-full rounded-xl border border-[#DCEAE2] bg-white py-2.5 pr-3.5 pl-8 text-sm font-semibold tabular-nums text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:col-span-3">
            <button
              type="submit"
              disabled={savingBudget}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78] disabled:opacity-60"
            >
              {savingBudget ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {savingBudget ? 'Saving...' : editingBudgetId ? 'Update' : 'Save Budget'}
            </button>
            {editingBudgetId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="rounded-xl border border-[#DCEAE2] px-3 py-2.5 text-sm font-semibold text-[#607080] hover:bg-[#F3F8F5] dark:border-[#1C4238] dark:text-[#8EB0A3]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {formError && (
          <p className="mt-2 text-xs font-medium text-[#F04450]">{formError}</p>
        )}

        {overallBudgetItem && totalCategoryAllocated > 0 && (
          <p className="mt-3 text-xs text-[#607080] dark:text-[#8EB0A3]">
            Total allocated across category budgets:{' '}
            <strong className="text-[#101D35] tabular-nums dark:text-white">
              {formatINR(totalCategoryAllocated)}
            </strong>{' '}
            (Monthly Overall target:{' '}
            <strong className="text-[#101D35] tabular-nums dark:text-white">
              {formatINR(overallBudgetItem.budget.monthlyLimit)}
            </strong>
            )
          </p>
        )}
      </div>

      {/* Category Budgets Grid */}
      {categoryBudgetItems.length === 0 ? (
        <div className="ss-card rounded-[20px] border-dashed p-12 text-center">
          <p className="text-sm font-bold text-[#101D35] dark:text-white">
            No category budgets set for {formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
            Use the form above to add category limits like Food &amp; Dining (₹7,000).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {categoryBudgetItems.map((item) => {
            const isExceeded = item.status === 'exceeded';
            const isWarning = item.status === 'warning';
            const barColor = isExceeded
              ? 'bg-[#F04450]'
              : item.percentage >= 85
              ? 'bg-[#FFA32A]'
              : isWarning
              ? 'bg-[#FFC343]'
              : 'bg-[#079B78]';
            const clampedWidth = Math.min(100, Math.max(0, item.percentage));
            const palette = getCategoryIconPalette(item.budget.category);

            return (
              <div
                key={item.budget.id}
                className={`ss-card rounded-[20px] p-5 ${
                  isExceeded
                    ? 'border-[#FACCD2] dark:border-[#5C2229]'
                    : isWarning
                    ? 'border-[#FFE0B5] dark:border-[#5C4118]'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${palette.bg} ${palette.text}`}
                    >
                      <CategoryIcon category={item.budget.category} className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h4 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                        {item.budget.category}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                        Limit: {formatINR(item.budget.monthlyLimit)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item.budget)}
                      aria-label={`Edit ${item.budget.category} budget`}
                      className="rounded-lg p-1.5 text-[#607080] hover:bg-[#E8F8F1] hover:text-[#00866A] dark:text-[#8EB0A3]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(item.budget)}
                      aria-label={`Delete ${item.budget.category} budget`}
                      className="rounded-lg p-1.5 text-[#607080] hover:bg-[#FDECEF] hover:text-[#F04450] dark:text-[#8EB0A3]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                      Spent:{' '}
                      <strong className="text-[#101D35] dark:text-white">
                        {formatINR(item.spent)}
                      </strong>
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        isExceeded
                          ? 'text-[#F04450]'
                          : isWarning
                          ? 'text-[#E07A00]'
                          : 'text-[#049B70]'
                      }`}
                    >
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF5F0] dark:bg-[#16372F]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${clampedWidth}%` }}
                    />
                  </div>
                </div>

                {/* Status Footer */}
                <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                  {isExceeded ? (
                    <div className="flex items-center gap-1.5 font-semibold text-[#F04450]">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        Budget exceeded by {formatINR(Math.abs(item.remaining))}
                      </span>
                    </div>
                  ) : isWarning ? (
                    <div className="flex items-center gap-1.5 font-semibold text-[#E07A00]">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFA32A]" />
                      <span>
                        Approaching limit: {formatINR(item.remaining)} remaining
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 font-semibold text-[#049B70]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>On track: {formatINR(item.remaining)} remaining</span>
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
        confirmLabel={deleting ? 'Deleting...' : 'Delete Budget'}
        onConfirm={() => {
          if (deletingBudget && !deleting) {
            setDeleting(true);
            void deleteBudget(deletingBudget.id).then((ok) => {
              setDeleting(false);
              if (ok) {
                showToast(`Deleted ${deletingBudget.category} budget.`, 'info');
                setDeletingBudget(null);
              }
            });
          }
        }}
        onCancel={() => {
          if (!deleting) setDeletingBudget(null);
        }}
      />
    </div>
  );
};
