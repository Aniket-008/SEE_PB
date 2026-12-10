import React, { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  PiggyBank,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryBadge } from '../components/CategoryBadge';
import { MonthSelector } from '../components/MonthSelector';
import { useFinance } from '../context/FinanceContext';
import {
  calculateMonthlySummary,
  getBudgetProgressList,
  getCategoryBreakdown,
  getMonthTransactions,
  getSixMonthTrend,
  getSmartAlerts,
} from '../utils/analytics';
import {
  formatCompactINR,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
} from '../utils/formatters';

interface DashboardPageProps {
  onOpenAddTransaction: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenAddTransaction,
}) => {
  const {
    transactions,
    budgets,
    settings,
    selectedMonth,
    setSelectedMonth,
    setActivePage,
  } = useFinance();

  const summary = useMemo(
    () =>
      calculateMonthlySummary(
        transactions,
        budgets,
        selectedMonth,
        settings.monthlyBudgetPreference
      ),
    [transactions, budgets, selectedMonth, settings.monthlyBudgetPreference]
  );

  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const sixMonthTrend = useMemo(
    () => getSixMonthTrend(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const recentTransactions = useMemo(
    () => getMonthTransactions(transactions, selectedMonth).slice(0, 5),
    [transactions, selectedMonth]
  );

  const budgetProgress = useMemo(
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

  const monthExpenseCount = useMemo(
    () =>
      getMonthTransactions(transactions, selectedMonth).filter(
        (t) => t.type === 'expense'
      ).length,
    [transactions, selectedMonth]
  );

  const monthIncomeCount = summary.totalTransactions - monthExpenseCount;

  const isBudgetExceeded = summary.remainingBudget < 0;

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Financial Overview — {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-xs text-slate-500">
            Real-time breakdown of your spending, income, and monthly budget thresholds.
          </p>
        </div>
        <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Expenses */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Expenses
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Across {monthExpenseCount} expense {monthExpenseCount === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        {/* Total Income */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Income
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
            {formatINR(summary.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.totalIncome > 0
              ? `Net savings: ${formatINR(summary.savings)}`
              : `Across ${monthIncomeCount} income entries`}
          </p>
        </div>

        {/* Remaining Budget */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {isBudgetExceeded ? 'Budget Exceeded' : 'Remaining Budget'}
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                isBudgetExceeded
                  ? 'bg-red-50 text-red-600'
                  : 'bg-sky-50 text-sky-600'
              }`}
            >
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${
              isBudgetExceeded ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {isBudgetExceeded
              ? `-${formatINR(Math.abs(summary.remainingBudget))}`
              : formatINR(summary.remainingBudget)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Monthly limit: {formatINR(summary.overallBudgetLimit)}
          </p>
        </div>

        {/* Total Transactions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Transactions
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {summary.totalTransactions}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {monthIncomeCount} income • {monthExpenseCount} expenses
          </p>
        </div>
      </section>

      {/* Smart Alerts */}
      <section aria-label="Smart Alerts">
        {smartAlerts.length > 0 ? (
          <div className="space-y-2.5">
            {smartAlerts.map((alert) => {
              const isDanger = alert.severity === 'danger';
              return (
                <div
                  key={alert.id}
                  role="alert"
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
                    isDanger
                      ? 'border-red-200 bg-red-50/70 text-red-900'
                      : 'border-amber-200 bg-amber-50/70 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {isDanger ? (
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <p className="text-sm font-semibold">{alert.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                        {alert.message}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('budgets')}
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isDanger
                        ? 'bg-red-100 text-red-800 hover:bg-red-200'
                        : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                    }`}
                  >
                    Review
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <p className="text-xs font-medium sm:text-sm">
                All budgets are within safe limits for {formatMonthLabel(selectedMonth)}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('insights')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              View insights →
            </button>
          </div>
        )}
      </section>

      {/* Charts Row: Expense Breakdown & 6-Month Spending Trend */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* A. Expense Breakdown Doughnut */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Expense Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Category share for {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
              {formatINR(summary.totalExpenses)}
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <CreditCard className="h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">
                No expenses recorded for {formatMonthLabel(selectedMonth)}
              </p>
              <button
                type="button"
                onClick={onOpenAddTransaction}
                className="mt-3 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                + Add Expense
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => [formatINR(value), 'Spent']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {categoryBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate font-medium text-slate-700">
                        {item.category}
                      </span>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatINR(item.amount)}
                      </span>
                      <span className="ml-1.5 text-slate-400">
                        {item.percentage.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* B. Monthly Spending Trend */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Monthly Spending Trend
              </h3>
              <p className="text-xs text-slate-500">
                Income vs Expenses over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" />
                Expenses
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthTrend}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactINR(v)}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatINR(value),
                    name === 'income' ? 'Income' : 'Expenses',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="income"
                  name="income"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="expenses"
                  name="expenses"
                  fill="#1e293b"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent Transactions & Budget Overview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* C. Recent Transactions */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500">
                Latest 5 entries in {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('transactions')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center text-center">
              <Receipt className="h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">
                No transactions found for {formatMonthLabel(selectedMonth)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Add a transaction manually, paste an SMS, or upload a CSV statement.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const isIncome = tx.type === 'income';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isIncome
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {tx.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <CategoryBadge
                            category={tx.category}
                            categorizationMethod={tx.categorizationMethod}
                            source={tx.source}
                            showMethod
                          />
                          <span className="text-[11px] text-slate-400">
                            {formatDateDisplay(tx.date)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          isIncome ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </p>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        {tx.type}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* D. Budget Overview */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Budget Overview
              </h3>
              <p className="text-xs text-slate-500">
                Category spending progress
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('budgets')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {budgetProgress.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-slate-600">
                No category budgets configured for {formatMonthLabel(selectedMonth)}
              </p>
              <button
                type="button"
                onClick={() => setActivePage('budgets')}
                className="mt-3 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                Set Monthly Budgets
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {budgetProgress.slice(0, 6).map((item) => {
                const barColor =
                  item.status === 'exceeded'
                    ? 'bg-red-500'
                    : item.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
                const clampedWidth = Math.min(100, Math.max(0, item.percentage));

                return (
                  <div key={item.budget.id}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {item.budget.category === 'Overall'
                          ? 'Monthly Overall'
                          : item.budget.category}
                      </span>
                      <span className="tabular-nums text-slate-600">
                        <strong className="text-slate-900">
                          {formatINR(item.spent)}
                        </strong>{' '}
                        / {formatINR(item.budget.monthlyLimit)} (
                        <span
                          className={
                            item.status === 'exceeded'
                              ? 'font-semibold text-red-600'
                              : item.status === 'warning'
                              ? 'font-semibold text-amber-600'
                              : 'text-slate-600'
                          }
                        >
                          {item.percentage.toFixed(0)}%
                        </span>
                        )
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${clampedWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
