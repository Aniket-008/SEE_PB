import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  FileText,
  FileUp,
  Lightbulb,
  PiggyBank,
  Plus,
  Receipt,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryIcon, getCategoryIconPalette } from '../components/CategoryIcon';
import { MonthSelector } from '../components/MonthSelector';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import {
  TrendRange,
  calculateMonthlySummary,
  getBudgetProgressList,
  getCategoryBreakdown,
  getDashboardSmartInsight,
  getMonthTransactions,
  getSpendingTrendByRange,
  getSummarySparklines,
} from '../utils/analytics';
import {
  formatCompactINR,
  formatDateTimeDisplay,
  formatINR,
  formatMonthLabel,
} from '../utils/formatters';

interface DashboardPageProps {
  onOpenAddTransaction: () => void;
}

interface MiniSparklineProps {
  values: number[];
  color: string;
  id: string;
}

const MiniSparkline: React.FC<MiniSparklineProps> = ({ values, color, id }) => {
  const safeValues =
    values.length >= 2 && values.some((v) => v > 0)
      ? values
      : [0, 0, 0, 0, 0, 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = max - min || 1;
  const width = 140;
  const height = 28;
  const padY = 4;

  const points = safeValues.map((val, idx) => {
    const x = (idx / (safeValues.length - 1)) * width;
    const y = height - padY - ((val - min) / span) * (height - padY * 2);
    return { x, y };
  });

  // Smooth quadratic curve path
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    linePath += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  linePath += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-7 w-full overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};

const BotanicalAccent: React.FC = () => (
  <svg
    viewBox="0 0 180 96"
    className="pointer-events-none absolute -top-2 right-[35%] hidden h-20 w-40 opacity-55 lg:block dark:opacity-20"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M28 84C52 54 88 34 136 16"
      stroke="#9FD9C3"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M62 58C52 44 54 27 68 18C76 30 74 47 62 58Z"
      fill="#DDF5EB"
      stroke="#A7DEC8"
      strokeWidth="1.1"
    />
    <path
      d="M92 40C84 26 90 10 105 5C110 19 105 33 92 40Z"
      fill="#E8F8F1"
      stroke="#B2E2CF"
      strokeWidth="1.1"
    />
    <path
      d="M78 48C94 46 110 52 118 66C101 68 86 62 78 48Z"
      fill="#DDF5EB"
      stroke="#A7DEC8"
      strokeWidth="1.1"
    />
    <path
      d="M114 27C128 24 142 29 149 41C134 44 121 38 114 27Z"
      fill="#E8F8F1"
      stroke="#B2E2CF"
      strokeWidth="1.1"
    />
  </svg>
);

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenAddTransaction,
}) => {
  const { displayName: authDisplayName } = useAuth();
  const {
    transactions,
    budgets,
    settings,
    selectedMonth,
    setSelectedMonth,
    setActivePage,
  } = useFinance();

  const [trendRange, setTrendRange] = useState<TrendRange>('6M');
  const [dismissedInsightId, setDismissedInsightId] = useState<string | null>(null);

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

  const sparklines = useMemo(
    () =>
      getSummarySparklines(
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

  const spendingTrend = useMemo(
    () => getSpendingTrendByRange(transactions, selectedMonth, trendRange),
    [transactions, selectedMonth, trendRange]
  );

  const recentTransactions = useMemo(
    () => getMonthTransactions(transactions, selectedMonth).slice(0, 5),
    [transactions, selectedMonth]
  );

  const categoryBudgets = useMemo(
    () =>
      getBudgetProgressList(transactions, budgets, selectedMonth).filter(
        (b) => b.budget.category !== 'Overall'
      ),
    [transactions, budgets, selectedMonth]
  );

  const smartInsight = useMemo(
    () =>
      getDashboardSmartInsight(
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

  const isInsightVisible =
    smartInsight !== null && dismissedInsightId !== smartInsight.id;

  const trendSubtitle =
    trendRange === '6M'
      ? 'Your expenses over the last 6 months'
      : trendRange === '1Y'
      ? 'Your expenses over the last 12 months'
      : 'Your expenses across all recorded months';

  return (
    <div className="relative space-y-4">
      <BotanicalAccent />

      {/* Welcome Header */}
      <section className="relative z-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="font-display text-[20px] font-extrabold tracking-tight text-[#101D35] sm:text-[26px] dark:text-[#F1F8F5]">
            Welcome back{(authDisplayName || settings.displayName) && (authDisplayName || settings.displayName) !== 'User' ? `, ${authDisplayName || settings.displayName}` : ''}! 👋
          </h1>
          <p className="mt-0.5 text-[12.5px] font-medium text-[#607080] sm:text-[13px] dark:text-[#8EB0A3]">
            Here&apos;s your financial overview for {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <MonthSelector selectedMonth={selectedMonth} onChange={setSelectedMonth} />
          <button
            type="button"
            onClick={onOpenAddTransaction}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#00866A] px-3.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.24)] transition-all hover:bg-[#079B78] active:scale-[0.99] sm:h-10 sm:px-4 sm:text-[13px]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </section>

      {/* Empty New-User Onboarding Banner (shown only when user has 0 transactions) */}
      {transactions.length === 0 && (
        <section className="relative z-10 rounded-[20px] border border-[#C2EBDA] bg-[#E8F8F1] p-5 dark:border-[#1E5446] dark:bg-[#123B31]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00866A] text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#003F35] dark:text-white">
                  Welcome to SpendSense — get started with your finances
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#23364A] dark:text-[#D2E5DD]">
                  Your account starts with a clean slate. Record your first expense or income, import a CSV bank statement or UPI SMS alert, or set your first monthly budget to unlock spending trends and smart alerts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenAddTransaction}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#00866A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#079B78]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Transaction
              </button>
              <button
                type="button"
                onClick={() => setActivePage('import')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C2EBDA] bg-white px-3.5 text-xs font-semibold text-[#003F35] transition-colors hover:bg-[#F3F8F5] dark:border-[#1E5446] dark:bg-[#0E2922] dark:text-[#DDF5EB]"
              >
                <FileUp className="h-3.5 w-3.5 text-[#00866A] dark:text-[#66E3C2]" />
                Import Statement
              </button>
              <button
                type="button"
                onClick={() => setActivePage('budgets')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C2EBDA] bg-white px-3.5 text-xs font-semibold text-[#003F35] transition-colors hover:bg-[#F3F8F5] dark:border-[#1E5446] dark:bg-[#0E2922] dark:text-[#DDF5EB]"
              >
                <PiggyBank className="h-3.5 w-3.5 text-[#00866A] dark:text-[#66E3C2]" />
                Set Your First Budget
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Four Financial Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Total Expenses */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-4.5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#607080] dark:text-[#8EB0A3]">
                Total Expenses
              </p>
              <p className="mt-1.5 text-[24px] font-extrabold tracking-tight text-[#101D35] tabular-nums dark:text-white">
                {formatINR(summary.totalExpenses)}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5F6F1] text-[#00866A] dark:bg-[#123B31] dark:text-[#35B89A]">
              <Wallet className="h-[18px] w-[18px]" />
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold">
            {sparklines.expensesChangePct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 ${
                  sparklines.expensesChangePct > 0
                    ? 'text-[#F04450]'
                    : 'text-[#049B70]'
                }`}
              >
                {sparklines.expensesChangePct > 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {Math.abs(sparklines.expensesChangePct).toFixed(0)}% vs last month
              </span>
            ) : (
              <span className="text-[#607080] dark:text-[#8EB0A3]">
                {monthExpenseCount} expense entries
              </span>
            )}
          </div>

          <div className="mt-2">
            <MiniSparkline
              id="expenses"
              values={sparklines.expensesSeries}
              color="#079B78"
            />
          </div>
        </div>

        {/* Card 2: Total Income */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-4.5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#607080] dark:text-[#8EB0A3]">
                Total Income
              </p>
              <p className="mt-1.5 text-[24px] font-extrabold tracking-tight text-[#101D35] tabular-nums dark:text-white">
                {formatINR(summary.totalIncome)}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4FF] text-[#3195F2] dark:bg-[#122A42] dark:text-[#5BAEFF]">
              <Banknote className="h-[18px] w-[18px]" />
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold">
            {sparklines.incomeChangePct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 ${
                  sparklines.incomeChangePct >= 0
                    ? 'text-[#049B70]'
                    : 'text-[#F04450]'
                }`}
              >
                {sparklines.incomeChangePct >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {Math.abs(sparklines.incomeChangePct).toFixed(0)}% vs last month
              </span>
            ) : (
              <span className="text-[#049B70]">
                Net savings: {formatINR(summary.savings)}
              </span>
            )}
          </div>

          <div className="mt-2">
            <MiniSparkline
              id="income"
              values={sparklines.incomeSeries}
              color="#3195F2"
            />
          </div>
        </div>

        {/* Card 3: Remaining Budget */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-4.5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#607080] dark:text-[#8EB0A3]">
                {isBudgetExceeded ? 'Budget Exceeded' : 'Remaining Budget'}
              </p>
              <p
                className={`mt-1.5 text-[24px] font-extrabold tracking-tight tabular-nums ${
                  isBudgetExceeded
                    ? 'text-[#F04450]'
                    : 'text-[#101D35] dark:text-white'
                }`}
              >
                {isBudgetExceeded
                  ? `-${formatINR(Math.abs(summary.remainingBudget))}`
                  : formatINR(summary.remainingBudget)}
              </p>
            </div>
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                isBudgetExceeded
                  ? 'bg-[#FDECEF] text-[#F04450] dark:bg-[#3A171C]'
                  : 'bg-[#E8F8F1] text-[#049B70] dark:bg-[#123B31] dark:text-[#1AC896]'
              }`}
            >
              <PiggyBank className="h-[18px] w-[18px]" />
            </div>
          </div>

          <div className="mt-2.5 text-[11px] font-semibold">
            <span
              className={
                isBudgetExceeded
                  ? 'text-[#F04450]'
                  : 'text-[#607080] dark:text-[#8EB0A3]'
              }
            >
              of {formatINR(summary.overallBudgetLimit)} budget •{' '}
              <span className="text-[#049B70]">
                {Math.max(0, 100 - sparklines.budgetUsedPct).toFixed(0)}% left
              </span>
            </span>
          </div>

          <div className="mt-2">
            <MiniSparkline
              id="budget"
              values={sparklines.remainingSeries}
              color={isBudgetExceeded ? '#F04450' : '#13A984'}
            />
          </div>
        </div>

        {/* Card 4: Total Transactions */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-4.5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-[#607080] dark:text-[#8EB0A3]">
                Total Transactions
              </p>
              <p className="mt-1.5 text-[24px] font-extrabold tracking-tight text-[#101D35] tabular-nums dark:text-white">
                {summary.totalTransactions}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3EEFF] text-[#8959D8] dark:bg-[#271C3D] dark:text-[#A980EE]">
              <FileText className="h-[18px] w-[18px]" />
            </div>
          </div>

          <div className="mt-2.5 text-[11px] font-semibold text-[#607080] dark:text-[#8EB0A3]">
            <span>
              {monthIncomeCount} income • {monthExpenseCount} expenses
            </span>
          </div>

          <div className="mt-2">
            <MiniSparkline
              id="txs"
              values={sparklines.txCountSeries}
              color="#8959D8"
            />
          </div>
        </div>
      </section>

      {/* Middle Analytics Row: Monthly Spending Trend (~62%) & Expense Breakdown (~38%) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[62fr_38fr]">
        {/* Left Card: Monthly Spending Trend */}
        <div className="ss-card rounded-[20px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[16px] font-bold text-[#101D35] dark:text-white">
                Monthly Spending Trend
              </h2>
              <p className="text-[12px] text-[#607080] dark:text-[#8EB0A3]">
                {trendSubtitle}
              </p>
            </div>

            <div
              className="inline-flex rounded-xl bg-[#F3F8F5] p-1 dark:bg-[#0A221D]"
              role="group"
              aria-label="Spending trend range"
            >
              {(['6M', '1Y', 'All'] as TrendRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTrendRange(range)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    trendRange === range
                      ? 'bg-[#00866A] text-white shadow-2xs'
                      : 'text-[#607080] hover:text-[#101D35] dark:text-[#8EB0A3] dark:hover:text-white'
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 h-[215px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={spendingTrend}
                margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="spendingAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ss-primary)" stopOpacity={0.26} />
                    <stop offset="85%" stopColor="var(--ss-mint)" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--ss-border)"
                  strokeOpacity={0.8}
                />
                <XAxis
                  dataKey="shortMonth"
                  tick={{ fontSize: 11, fill: 'var(--ss-text-muted)', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactINR(v)}
                  tick={{ fontSize: 11, fill: '#607080', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number) => [formatINR(value), 'Spent']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label || ''
                  }
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid var(--ss-border)',
                    backgroundColor: 'var(--ss-card)',
                    color: 'var(--ss-text-primary)',
                    fontSize: '12px',
                    fontWeight: 600,
                    boxShadow: '0 8px 24px rgba(0, 63, 53, 0.12)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  stroke="var(--ss-primary-mid)"
                  strokeWidth={2.75}
                  fill="url(#spendingAreaGrad)"
                  isAnimationActive={false}
                  dot={{
                    r: 4,
                    fill: '#FFFFFF',
                    stroke: '#079B78',
                    strokeWidth: 2.5,
                  }}
                  activeDot={{
                    r: 6,
                    fill: '#00866A',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Card: Expense Breakdown */}
        <div className="ss-card rounded-[20px] p-5">
          <div>
            <h2 className="font-display text-[16px] font-bold text-[#101D35] dark:text-white">
              Expense Breakdown
            </h2>
            <p className="text-[12px] text-[#607080] dark:text-[#8EB0A3]">
              Where your money goes
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex h-[215px] flex-col items-center justify-center text-center">
              <CreditCard className="h-9 w-9 text-[#B6C1CA]" />
              <p className="mt-2 text-sm font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                No expenses recorded for {formatMonthLabel(selectedMonth)}
              </p>
              <button
                type="button"
                onClick={onOpenAddTransaction}
                className="mt-3 rounded-xl bg-[#E8F8F1] px-3 py-1.5 text-xs font-semibold text-[#00866A] hover:bg-[#DDF5EB]"
              >
                + Add Expense
              </button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[195px_1fr]">
              {/* Doughnut Chart with Center Total */}
              <div className="relative mx-auto h-[200px] w-[195px]">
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
                      paddingAngle={2.5}
                      cornerRadius={4}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        formatINR(value),
                        name,
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #DCEAE2',
                        fontSize: '12px',
                        fontWeight: 600,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#607080] dark:text-[#8EB0A3]">
                    Total
                  </span>
                  <span className="mt-0.5 text-[16px] font-extrabold text-[#101D35] tabular-nums dark:text-white">
                    {formatINR(summary.totalExpenses)}
                  </span>
                </div>
              </div>

              {/* Right Legend */}
              <div className="space-y-2.5 pr-1">
                {categoryBreakdown.slice(0, 6).map((item) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate font-medium text-[#23364A] dark:text-[#D2E5DD]">
                        {item.category}
                      </span>
                    </div>
                    <span className="shrink-0 font-bold text-[#101D35] tabular-nums dark:text-white">
                      {Math.round(item.percentage)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Content Row: Recent Transactions & Budget Overview */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left Card: Recent Transactions */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-5">
          <div>
            <div className="flex items-center justify-between pb-3">
              <div>
                <h2 className="font-display text-[16px] font-bold text-[#101D35] dark:text-white">
                  Recent Transactions
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('transactions')}
                className="text-[12px] font-bold text-[#00866A] transition-colors hover:text-[#079B78] dark:text-[#13A984]"
              >
                View All
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center text-center">
                <Receipt className="h-9 w-9 text-[#B6C1CA]" />
                <p className="mt-2 text-sm font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                  No transactions found for {formatMonthLabel(selectedMonth)}
                </p>
                <p className="mt-1 text-xs text-[#607080] dark:text-[#8EB0A3]">
                  Add a transaction manually, paste an SMS, or upload a CSV statement.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF5F0] dark:divide-[#16372F]">
                {recentTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const palette = getCategoryIconPalette(tx.category);
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${palette.bg} ${palette.text}`}
                        >
                          <CategoryIcon
                            category={tx.category}
                            type={tx.type}
                            className="h-4 w-4"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[#101D35] dark:text-white">
                            {tx.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] font-medium text-[#607080] dark:text-[#8EB0A3]">
                            {tx.category} • {tx.paymentMethod} •{' '}
                            {formatDateTimeDisplay(tx.date, tx.createdAt)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 text-[13px] font-extrabold tabular-nums ${
                          isIncome ? 'text-[#049B70]' : 'text-[#F04450]'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Card: Budget Overview + Smart Insight */}
        <div className="ss-card flex flex-col justify-between rounded-[20px] p-5">
          <div>
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-[16px] font-bold text-[#101D35] dark:text-white">
                Budget Overview
              </h2>
              <button
                type="button"
                onClick={() => setActivePage('budgets')}
                className="text-[12px] font-bold text-[#00866A] transition-colors hover:text-[#079B78] dark:text-[#13A984]"
              >
                Manage Budgets
              </button>
            </div>

            {categoryBudgets.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center text-center">
                <p className="text-sm font-semibold text-[#23364A] dark:text-[#D2E5DD]">
                  No category budgets configured for {formatMonthLabel(selectedMonth)}
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('budgets')}
                  className="mt-3 rounded-xl bg-[#E8F8F1] px-3 py-1.5 text-xs font-semibold text-[#00866A] hover:bg-[#DDF5EB]"
                >
                  Set Monthly Budgets
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {categoryBudgets.slice(0, 5).map((item) => {
                  const pct = Math.round(item.percentage);
                  const barColor =
                    item.percentage >= 100
                      ? 'bg-[#F04450]'
                      : item.percentage >= 85
                      ? 'bg-[#FFA32A]'
                      : item.percentage >= 75
                      ? 'bg-[#FFC343]'
                      : 'bg-[#079B78]';
                  const pctTextColor =
                    item.percentage >= 100
                      ? 'text-[#F04450]'
                      : item.percentage >= 85
                      ? 'text-[#E07A00]'
                      : item.percentage >= 75
                      ? 'text-[#B87D00]'
                      : 'text-[#049B70]';
                  const clampedWidth = Math.min(100, Math.max(0, item.percentage));
                  const palette = getCategoryIconPalette(item.budget.category);

                  return (
                    <div key={item.budget.id}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${palette.bg} ${palette.text}`}
                          >
                            <CategoryIcon
                              category={item.budget.category}
                              className="h-3 w-3"
                            />
                          </span>
                          <span className="truncate font-semibold text-[#101D35] dark:text-white">
                            {item.budget.category}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                          <span className="text-[11px] font-medium text-[#607080] dark:text-[#8EB0A3]">
                            <strong className="font-bold text-[#101D35] dark:text-white">
                              {formatINR(item.spent)}
                            </strong>{' '}
                            / {formatINR(item.budget.monthlyLimit)}
                          </span>
                          <span
                            className={`w-9 text-right text-[11px] font-bold ${pctTextColor}`}
                          >
                            {pct}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF5F0] dark:bg-[#16372F]">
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

          {/* Mint-Green Smart Insight Alert */}
          {isInsightVisible && smartInsight && (
            <div className="mt-3.5 flex items-start justify-between gap-2.5 rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] px-3.5 py-2.5 dark:border-[#1E5446] dark:bg-[#123B31]">
              <div className="flex min-w-0 items-start gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DDF5EB] text-[#00866A] dark:bg-[#0A5144] dark:text-[#66E3C2]">
                  <Lightbulb className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-[#003F35] dark:text-[#DDF5EB]">
                    {smartInsight.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug font-medium text-[#23364A] dark:text-[#B9DCD0]">
                    {smartInsight.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedInsightId(smartInsight.id)}
                aria-label="Dismiss insight"
                className="shrink-0 rounded-lg p-1 text-[#607080] transition-colors hover:bg-[#DDF5EB] hover:text-[#003F35] dark:text-[#8EB0A3] dark:hover:bg-[#1C4D40]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
