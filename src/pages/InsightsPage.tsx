import React, { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Crown,
  Flame,
  Lightbulb,
  PiggyBank,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryBadge } from '../components/CategoryBadge';
import { MonthSelector } from '../components/MonthSelector';
import { useFinance } from '../context/FinanceContext';
import {
  generateAnalyticsReport,
  getPreviousMonthKey,
  getSixMonthTrend,
} from '../utils/analytics';
import {
  formatCompactINR,
  formatDateDisplay,
  formatINR,
  formatMonthLabel,
} from '../utils/formatters';

export const InsightsPage: React.FC = () => {
  const { transactions, budgets, settings, selectedMonth, setSelectedMonth } =
    useFinance();

  const report = useMemo(
    () =>
      generateAnalyticsReport(
        transactions,
        budgets,
        selectedMonth,
        settings.monthlyBudgetPreference
      ),
    [transactions, budgets, selectedMonth, settings.monthlyBudgetPreference]
  );

  const sixMonthTrend = useMemo(
    () => getSixMonthTrend(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const prevMonthKey = useMemo(
    () => getPreviousMonthKey(selectedMonth),
    [selectedMonth]
  );

  const currentMonthLabel = formatMonthLabel(selectedMonth, true);
  const prevMonthLabel = formatMonthLabel(prevMonthKey, true);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Spending Insights & Analytics — {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-xs text-slate-500">
            Calculated directly from your saved transactions and budgets.
          </p>
        </div>
        <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Key Metrics Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Total Monthly Expenditure */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Expenditure
            </span>
            <Wallet className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(report.totalMonthlyExpenditure)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.monthlyDiffPct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 font-semibold ${
                  report.monthlyDiffAmount > 0
                    ? 'text-rose-600'
                    : 'text-emerald-600'
                }`}
              >
                {report.monthlyDiffAmount > 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {Math.abs(report.monthlyDiffPct).toFixed(1)}% vs {prevMonthLabel} (
                {formatINR(report.previousMonthExpenditure)})
              </span>
            ) : (
              `No expense records in ${prevMonthLabel} for comparison`
            )}
          </p>
        </div>

        {/* Average Daily Expenditure */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Avg. Daily Spending
            </span>
            <CalendarDays className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(Math.round(report.averageDailyExpenditure))}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Averaged across {report.daysConsidered}{' '}
            {report.daysConsidered === 1 ? 'day' : 'days'} in {currentMonthLabel}
          </p>
        </div>

        {/* Savings Estimate */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Savings Estimate
            </span>
            <PiggyBank className="h-4 w-4 text-emerald-600" />
          </div>
          <p
            className={`mt-2.5 text-2xl font-bold tabular-nums ${
              report.savingsEstimate >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatINR(report.savingsEstimate)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report.totalMonthlyIncome > 0
              ? `Income ${formatINR(report.totalMonthlyIncome)} • Savings rate ${report.savingsRate?.toFixed(1)}%`
              : 'Add income records to compute savings rate'}
          </p>
        </div>

        {/* Highest Spending Category */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Highest Category
            </span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          {report.highestCategory ? (
            <>
              <p className="mt-2.5 text-lg font-bold text-slate-900">
                {report.highestCategory.category}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatINR(report.highestCategory.amount)} (
                {report.highestCategory.percentage.toFixed(1)}% of expenses)
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-slate-400">No expenses yet</p>
          )}
        </div>

        {/* Lowest Spending Category */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Lowest Category
            </span>
            <TrendingDown className="h-4 w-4 text-emerald-500" />
          </div>
          {report.lowestCategory ? (
            <>
              <p className="mt-2.5 text-lg font-bold text-slate-900">
                {report.lowestCategory.category}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatINR(report.lowestCategory.amount)} (
                {report.lowestCategory.percentage.toFixed(1)}% of expenses)
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-slate-400">No expenses yet</p>
          )}
        </div>

        {/* Highest Individual Transaction */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Highest Single Expense
            </span>
            <Crown className="h-4 w-4 text-violet-500" />
          </div>
          {report.highestTransaction ? (
            <>
              <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(report.highestTransaction.amount)}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate font-medium text-slate-700">
                  {report.highestTransaction.title}
                </span>
                <span>•</span>
                <span className="shrink-0">
                  {formatDateDisplay(report.highestTransaction.date)}
                </span>
              </div>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-slate-400">No expenses yet</p>
          )}
        </div>
      </section>

      {/* Plain-English Automated Insights */}
      <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-emerald-950">
              Key Financial Takeaways
            </h3>
            <p className="text-xs text-emerald-800/80">
              Dynamically computed from your {currentMonthLabel} records
            </p>
          </div>
        </div>
        <ul className="mt-4 space-y-2.5">
          {report.narrativeInsights.map((insight, index) => (
            <li
              key={index}
              className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm text-slate-800 shadow-2xs"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span>{insight}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Charts Row: Category Comparison & Income vs Expense */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category-wise Comparison Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Category Comparison
              </h3>
              <p className="text-xs text-slate-500">
                {currentMonthLabel} vs {prevMonthLabel}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                {currentMonthLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                {prevMonthLabel}
              </span>
            </div>
          </div>

          {report.categoryComparisons.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No category spending data to compare yet.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.categoryComparisons}
                  margin={{ top: 8, right: 8, left: -12, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-20}
                    textAnchor="end"
                    height={54}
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
                      name === 'current' ? currentMonthLabel : prevMonthLabel,
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="previous"
                    name="previous"
                    fill="#cbd5e1"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="current"
                    name="current"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Income vs Expense Analysis */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Income vs Expense & Savings
              </h3>
              <p className="text-xs text-slate-500">
                6-month cashflow trajectory
              </p>
            </div>
          </div>

          <div className="mt-4 h-72 w-full">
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
                    name === 'income'
                      ? 'Income'
                      : name === 'expenses'
                      ? 'Expenses'
                      : 'Net Savings',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="income"
                  fill="#10b981"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expenses"
                  fill="#1e293b"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="savings"
                  fill="#0ea5e9"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Category Comparison Table */}
      {report.categoryComparisons.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Month-over-Month Category Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">{currentMonthLabel}</th>
                  <th className="px-5 py-3 text-right">{prevMonthLabel}</th>
                  <th className="px-5 py-3 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.categoryComparisons.map((row) => (
                  <tr key={row.category} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <CategoryBadge
                        category={
                          row.category as Parameters<typeof CategoryBadge>[0]['category']
                        }
                      />
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatINR(row.current)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-600 tabular-nums">
                      {formatINR(row.previous)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">
                      {row.diff === 0 ? (
                        <span className="text-slate-400">No change</span>
                      ) : (
                        <span
                          className={
                            row.diff > 0 ? 'text-rose-600' : 'text-emerald-600'
                          }
                        >
                          {row.diff > 0 ? '+' : '-'}
                          {formatINR(Math.abs(row.diff))}
                          {row.pctChange !== null
                            ? ` (${row.diff > 0 ? '+' : ''}${row.pctChange.toFixed(0)}%)`
                            : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
