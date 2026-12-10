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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
            Insights &amp; Analytics
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
            Expense trends, category comparisons, and savings insights for {formatMonthLabel(selectedMonth)}.
          </p>
        </div>
        <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Key Metrics Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Total Expenditure
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
            {formatINR(report.totalMonthlyExpenditure)}
          </p>
          <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
            {report.monthlyDiffPct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 font-semibold ${
                  report.monthlyDiffAmount > 0
                    ? 'text-[#F04450]'
                    : 'text-[#049B70]'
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

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Avg. Daily Spending
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF4FF] text-[#3195F2] dark:bg-[#122A42]">
              <CalendarDays className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
            {formatINR(Math.round(report.averageDailyExpenditure))}
          </p>
          <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
            Averaged across {report.daysConsidered}{' '}
            {report.daysConsidered === 1 ? 'day' : 'days'} in {currentMonthLabel}
          </p>
        </div>

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Savings Estimate
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F8F1] text-[#049B70] dark:bg-[#123B31]">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-2.5 text-2xl font-extrabold tabular-nums ${
              report.savingsEstimate >= 0 ? 'text-[#049B70]' : 'text-[#F04450]'
            }`}
          >
            {formatINR(report.savingsEstimate)}
          </p>
          <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
            {report.totalMonthlyIncome > 0
              ? `Income ${formatINR(report.totalMonthlyIncome)} • Savings rate ${report.savingsRate?.toFixed(1)}%`
              : 'Add income records to compute savings rate'}
          </p>
        </div>

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Highest Category
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFF4E5] text-[#FFA32A] dark:bg-[#3A2810]">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          {report.highestCategory ? (
            <>
              <p className="mt-2.5 text-lg font-extrabold text-[#101D35] dark:text-white">
                {report.highestCategory.category}
              </p>
              <p className="mt-1 text-xs text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                {formatINR(report.highestCategory.amount)} (
                {report.highestCategory.percentage.toFixed(1)}% of expenses)
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-[#607080]">No expenses yet</p>
          )}
        </div>

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Lowest Category
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F8F1] text-[#35B89A] dark:bg-[#123B31]">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          {report.lowestCategory ? (
            <>
              <p className="mt-2.5 text-lg font-extrabold text-[#101D35] dark:text-white">
                {report.lowestCategory.category}
              </p>
              <p className="mt-1 text-xs text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                {formatINR(report.lowestCategory.amount)} (
                {report.lowestCategory.percentage.toFixed(1)}% of expenses)
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-[#607080]">No expenses yet</p>
          )}
        </div>

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
              Highest Single Expense
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3EEFF] text-[#8959D8] dark:bg-[#271C3D]">
              <Crown className="h-4 w-4" />
            </div>
          </div>
          {report.highestTransaction ? (
            <>
              <p className="mt-2.5 text-2xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
                {formatINR(report.highestTransaction.amount)}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#607080] dark:text-[#8EB0A3]">
                <span className="truncate font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                  {report.highestTransaction.title}
                </span>
                <span>•</span>
                <span className="shrink-0">
                  {formatDateDisplay(report.highestTransaction.date)}
                </span>
              </div>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-[#607080]">No expenses yet</p>
          )}
        </div>
      </section>

      {/* Automated Smart Insights */}
      <section className="rounded-[20px] border border-[#C2EBDA] bg-[#E8F8F1] p-5 dark:border-[#1E5446] dark:bg-[#123B31]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#00866A] text-white">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#003F35] dark:text-white">
              Smart Insights from Your Data
            </h2>
            <p className="text-xs text-[#23364A] dark:text-[#A7CCC0]">
              Dynamically computed from your {currentMonthLabel} records
            </p>
          </div>
        </div>
        <ul className="mt-4 space-y-2.5">
          {report.narrativeInsights.map((insight, index) => (
            <li
              key={index}
              className="flex items-start gap-2.5 rounded-xl border border-[#DCEAE2] bg-white px-4 py-3 text-sm font-medium text-[#23364A] shadow-2xs dark:border-[#1C4238] dark:bg-[#0E2922] dark:text-[#D2E5DD]"
            >
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#079B78]" />
              <span>{insight}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Charts Row: Category Comparison & Income vs Expense */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="ss-card rounded-[20px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                Category Comparison
              </h3>
              <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                {currentMonthLabel} vs {prevMonthLabel}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#607080] dark:text-[#8EB0A3]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#079B78]" />
                {currentMonthLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#B6C1CA]" />
                {prevMonthLabel}
              </span>
            </div>
          </div>

          {report.categoryComparisons.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#607080]">
              No category spending data to compare yet.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.categoryComparisons}
                  margin={{ top: 8, right: 8, left: -12, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F1EC" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 10, fill: '#607080' }}
                    angle={-20}
                    textAnchor="end"
                    height={54}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactINR(v)}
                    tick={{ fontSize: 11, fill: '#607080' }}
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
                      border: '1px solid #DCEAE2',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="previous"
                    name="previous"
                    fill="#B6C1CA"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="current"
                    name="current"
                    fill="#079B78"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="ss-card rounded-[20px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#101D35] dark:text-white">
                Income vs Expenditure &amp; Savings
              </h3>
              <p className="text-xs text-[#607080] dark:text-[#8EB0A3]">
                6-month cashflow trajectory
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-[#607080] dark:text-[#8EB0A3]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#049B70]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#FFA32A]" />
                Expenses
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#3195F2]" />
                Savings
              </span>
            </div>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthTrend}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8F1EC" />
                <XAxis
                  dataKey="shortMonth"
                  tick={{ fontSize: 11, fill: '#607080' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactINR(v)}
                  tick={{ fontSize: 11, fill: '#607080' }}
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
                    border: '1px solid #DCEAE2',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="income"
                  fill="#049B70"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expenses"
                  fill="#FFA32A"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="savings"
                  fill="#3195F2"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Category Comparison Table */}
      {report.categoryComparisons.length > 0 && (
        <section className="ss-card overflow-hidden rounded-[20px]">
          <div className="border-b border-[#EDF5F0] px-5 py-4 dark:border-[#16372F]">
            <h3 className="font-display text-sm font-bold text-[#101D35] dark:text-white">
              Month-over-Month Category Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EDF5F0] bg-[#F7FAF8] text-[11px] font-bold uppercase tracking-wider text-[#607080] dark:border-[#16372F] dark:bg-[#0B211C] dark:text-[#8EB0A3]">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">{currentMonthLabel}</th>
                  <th className="px-5 py-3 text-right">{prevMonthLabel}</th>
                  <th className="px-5 py-3 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF5F0] dark:divide-[#16372F]">
                {report.categoryComparisons.map((row) => (
                  <tr
                    key={row.category}
                    className="hover:bg-[#F7FAF8] dark:hover:bg-[#112F28]"
                  >
                    <td className="px-5 py-3">
                      <CategoryBadge
                        category={
                          row.category as Parameters<typeof CategoryBadge>[0]['category']
                        }
                      />
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-[#101D35] tabular-nums dark:text-white">
                      {formatINR(row.current)}
                    </td>
                    <td className="px-5 py-3 text-right text-[#607080] tabular-nums dark:text-[#8EB0A3]">
                      {formatINR(row.previous)}
                    </td>
                    <td className="px-5 py-3 text-right font-bold tabular-nums">
                      {row.diff === 0 ? (
                        <span className="text-[#607080]">No change</span>
                      ) : (
                        <span
                          className={
                            row.diff > 0 ? 'text-[#F04450]' : 'text-[#049B70]'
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
