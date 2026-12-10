import { format, getDaysInMonth, parseISO, subMonths } from 'date-fns';
import {
  Budget,
  EXPENSE_CATEGORIES,
  Transaction,
  TransactionCategory,
} from '../types/finance';
import { CATEGORY_META, formatINR, formatMonthLabel, getMonthKey } from './formatters';

export interface MonthlySummary {
  totalExpenses: number;
  totalIncome: number;
  overallBudgetLimit: number;
  remainingBudget: number;
  totalTransactions: number;
  savings: number;
  savingsRate: number;
}

export interface CategoryBreakdownItem {
  category: TransactionCategory;
  amount: number;
  percentage: number;
  count: number;
  color: string;
}

export interface TrendPoint {
  monthKey: string;
  label: string;
  expenses: number;
  income: number;
  savings: number;
}

export interface BudgetProgress {
  budget: Budget;
  spent: number;
  remaining: number;
  percentage: number;
  status: 'normal' | 'warning' | 'exceeded';
}

export interface SmartAlert {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface CategoryComparisonItem {
  category: string;
  current: number;
  previous: number;
  diff: number;
  pctChange: number | null;
}

export interface AnalyticsReport {
  totalMonthlyExpenditure: number;
  totalMonthlyIncome: number;
  savingsEstimate: number;
  savingsRate: number | null;
  highestCategory: CategoryBreakdownItem | null;
  lowestCategory: CategoryBreakdownItem | null;
  averageDailyExpenditure: number;
  daysConsidered: number;
  highestTransaction: Transaction | null;
  previousMonthExpenditure: number;
  monthlyDiffAmount: number;
  monthlyDiffPct: number | null;
  categoryComparisons: CategoryComparisonItem[];
  narrativeInsights: string[];
}

export function getMonthTransactions(
  transactions: Transaction[],
  monthKey: string
): Transaction[] {
  return transactions
    .filter((tx) => getMonthKey(tx.date) === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function getPreviousMonthKey(monthKey: string): string {
  const parsed = parseISO(`${monthKey}-01`);
  return format(subMonths(parsed, 1), 'yyyy-MM');
}

export function getLastNMonthKeys(anchorMonthKey: string, count = 6): string[] {
  const anchor = parseISO(`${anchorMonthKey}-01`);
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(format(subMonths(anchor, i), 'yyyy-MM'));
  }
  return result;
}

export function getOverallBudgetLimit(
  budgets: Budget[],
  monthKey: string,
  defaultMonthlyBudget: number
): number {
  const monthOverall = budgets.find(
    (b) => b.month === monthKey && b.category === 'Overall'
  );
  if (monthOverall) return monthOverall.monthlyLimit;
  return defaultMonthlyBudget;
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  budgets: Budget[],
  monthKey: string,
  defaultMonthlyBudget: number
): MonthlySummary {
  const monthTxs = getMonthTransactions(transactions, monthKey);
  const totalExpenses = monthTxs
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = monthTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const overallBudgetLimit = getOverallBudgetLimit(budgets, monthKey, defaultMonthlyBudget);
  const remainingBudget = overallBudgetLimit - totalExpenses;
  const savings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;

  return {
    totalExpenses,
    totalIncome,
    overallBudgetLimit,
    remainingBudget,
    totalTransactions: monthTxs.length,
    savings,
    savingsRate,
  };
}

export function getCategoryBreakdown(
  transactions: Transaction[],
  monthKey: string
): CategoryBreakdownItem[] {
  const monthExpenses = getMonthTransactions(transactions, monthKey).filter(
    (t) => t.type === 'expense'
  );
  const total = monthExpenses.reduce((sum, t) => sum + t.amount, 0);
  if (total <= 0) return [];

  const map = new Map<TransactionCategory, { amount: number; count: number }>();
  for (const tx of monthExpenses) {
    const existing = map.get(tx.category) || { amount: 0, count: 0 };
    map.set(tx.category, {
      amount: existing.amount + tx.amount,
      count: existing.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      amount: Math.round(data.amount * 100) / 100,
      percentage: (data.amount / total) * 100,
      count: data.count,
      color: CATEGORY_META[category]?.color || '#64748b',
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function getSixMonthTrend(
  transactions: Transaction[],
  anchorMonthKey: string
): TrendPoint[] {
  const keys = getLastNMonthKeys(anchorMonthKey, 6);
  return keys.map((key) => {
    const txs = getMonthTransactions(transactions, key);
    const expenses = txs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const income = txs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    return {
      monthKey: key,
      label: formatMonthLabel(key, true),
      expenses: Math.round(expenses * 100) / 100,
      income: Math.round(income * 100) / 100,
      savings: Math.round((income - expenses) * 100) / 100,
    };
  });
}

export function getBudgetProgressList(
  transactions: Transaction[],
  budgets: Budget[],
  monthKey: string
): BudgetProgress[] {
  const monthExpenses = getMonthTransactions(transactions, monthKey).filter(
    (t) => t.type === 'expense'
  );
  const totalSpent = monthExpenses.reduce((sum, t) => sum + t.amount, 0);

  const monthBudgets = budgets.filter((b) => b.month === monthKey);

  return monthBudgets
    .map((budget) => {
      const spent =
        budget.category === 'Overall'
          ? totalSpent
          : monthExpenses
              .filter((t) => t.category === budget.category)
              .reduce((sum, t) => sum + t.amount, 0);

      const percentage = budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : 0;
      const remaining = budget.monthlyLimit - spent;
      let status: BudgetProgress['status'] = 'normal';
      if (percentage >= 100) {
        status = 'exceeded';
      } else if (percentage >= 80) {
        status = 'warning';
      }

      return {
        budget,
        spent: Math.round(spent * 100) / 100,
        remaining: Math.round(remaining * 100) / 100,
        percentage: Math.round(percentage * 10) / 10,
        status,
      };
    })
    .sort((a, b) => {
      if (a.budget.category === 'Overall') return -1;
      if (b.budget.category === 'Overall') return 1;
      return b.percentage - a.percentage;
    });
}

export function getSmartAlerts(
  transactions: Transaction[],
  budgets: Budget[],
  monthKey: string,
  defaultMonthlyBudget: number
): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const progressList = getBudgetProgressList(transactions, budgets, monthKey);

  // Check if Overall budget exists in list; if not, check defaultMonthlyBudget
  const hasExplicitOverall = progressList.some((p) => p.budget.category === 'Overall');
  if (!hasExplicitOverall && defaultMonthlyBudget > 0) {
    const summary = calculateMonthlySummary(
      transactions,
      budgets,
      monthKey,
      defaultMonthlyBudget
    );
    const pct = (summary.totalExpenses / defaultMonthlyBudget) * 100;
    if (pct >= 100) {
      alerts.push({
        id: 'overall-exceeded',
        severity: 'danger',
        title: 'Monthly overall budget exceeded',
        message: `You have spent ${formatINR(summary.totalExpenses)} against your ${formatINR(defaultMonthlyBudget)} monthly limit (${pct.toFixed(0)}%).`,
      });
    } else if (pct >= 80) {
      alerts.push({
        id: 'overall-warning',
        severity: 'warning',
        title: 'Approaching monthly overall budget',
        message: `You have consumed ${pct.toFixed(0)}% (${formatINR(summary.totalExpenses)}) of your ${formatINR(defaultMonthlyBudget)} monthly budget.`,
      });
    }
  }

  for (const item of progressList) {
    const label = item.budget.category === 'Overall' ? 'Monthly Overall' : item.budget.category;
    if (item.status === 'exceeded') {
      const overBy = item.spent - item.budget.monthlyLimit;
      alerts.push({
        id: `budget-exceeded-${item.budget.id}`,
        severity: 'danger',
        title: `${label} budget exceeded`,
        message: `Spent ${formatINR(item.spent)} out of ${formatINR(item.budget.monthlyLimit)} (${item.percentage.toFixed(0)}% — exceeded by ${formatINR(overBy)}).`,
      });
    } else if (item.status === 'warning') {
      alerts.push({
        id: `budget-warning-${item.budget.id}`,
        severity: 'warning',
        title: `${label} budget above 80%`,
        message: `Used ${item.percentage.toFixed(0)}% (${formatINR(item.spent)} of ${formatINR(item.budget.monthlyLimit)}). Only ${formatINR(item.remaining)} remaining.`,
      });
    }
  }

  // Month-over-month significant spending spike check (>= 15%)
  const currentExpenses = getMonthTransactions(transactions, monthKey)
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevExpenses = getMonthTransactions(transactions, prevMonthKey)
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  if (prevExpenses > 0 && currentExpenses > prevExpenses) {
    const increasePct = ((currentExpenses - prevExpenses) / prevExpenses) * 100;
    if (increasePct >= 15) {
      alerts.push({
        id: `mom-spike-${monthKey}`,
        severity: 'warning',
        title: 'Significant spending increase',
        message: `Spending is up ${increasePct.toFixed(0)}% (${formatINR(currentExpenses)}) compared to ${formatMonthLabel(prevMonthKey)} (${formatINR(prevExpenses)}).`,
      });
    }
  }

  return alerts;
}

export function generateAnalyticsReport(
  transactions: Transaction[],
  budgets: Budget[],
  monthKey: string,
  defaultMonthlyBudget: number
): AnalyticsReport {
  const currentTxs = getMonthTransactions(transactions, monthKey);
  const currentExpenses = currentTxs.filter((t) => t.type === 'expense');
  const currentIncome = currentTxs.filter((t) => t.type === 'income');

  const totalMonthlyExpenditure = currentExpenses.reduce((s, t) => s + t.amount, 0);
  const totalMonthlyIncome = currentIncome.reduce((s, t) => s + t.amount, 0);
  const savingsEstimate = totalMonthlyIncome - totalMonthlyExpenditure;
  const savingsRate =
    totalMonthlyIncome > 0 ? (savingsEstimate / totalMonthlyIncome) * 100 : null;

  const breakdown = getCategoryBreakdown(transactions, monthKey);
  const highestCategory = breakdown.length > 0 ? breakdown[0] : null;
  const lowestCategory = breakdown.length > 0 ? breakdown[breakdown.length - 1] : null;

  const now = new Date();
  const currentSystemMonth = format(now, 'yyyy-MM');
  const monthDate = parseISO(`${monthKey}-01`);
  const daysInSelectedMonth = getDaysInMonth(monthDate);
  const daysConsidered =
    monthKey === currentSystemMonth ? Math.max(1, now.getDate()) : daysInSelectedMonth;

  const averageDailyExpenditure =
    totalMonthlyExpenditure > 0 ? totalMonthlyExpenditure / daysConsidered : 0;

  const highestTransaction =
    currentExpenses.length > 0
      ? currentExpenses.reduce((max, tx) => (tx.amount > max.amount ? tx : max), currentExpenses[0])
      : null;

  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevTxs = getMonthTransactions(transactions, prevMonthKey);
  const prevExpenses = prevTxs.filter((t) => t.type === 'expense');
  const previousMonthExpenditure = prevExpenses.reduce((s, t) => s + t.amount, 0);

  const monthlyDiffAmount = totalMonthlyExpenditure - previousMonthExpenditure;
  const monthlyDiffPct =
    previousMonthExpenditure > 0
      ? (monthlyDiffAmount / previousMonthExpenditure) * 100
      : null;

  const allCategories = Array.from(
    new Set([
      ...EXPENSE_CATEGORIES,
      ...currentExpenses.map((t) => t.category),
      ...prevExpenses.map((t) => t.category),
    ])
  );

  const categoryComparisons: CategoryComparisonItem[] = allCategories
    .map((cat) => {
      const current = currentExpenses
        .filter((t) => t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      const previous = prevExpenses
        .filter((t) => t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      const diff = current - previous;
      const pctChange = previous > 0 ? (diff / previous) * 100 : null;
      return {
        category: cat,
        current: Math.round(current * 100) / 100,
        previous: Math.round(previous * 100) / 100,
        diff: Math.round(diff * 100) / 100,
        pctChange,
      };
    })
    .filter((item) => item.current > 0 || item.previous > 0)
    .sort((a, b) => b.current - a.current || b.previous - a.previous);

  const narrativeInsights: string[] = [];

  if (currentExpenses.length === 0) {
    narrativeInsights.push(
      `No expense transactions recorded for ${formatMonthLabel(monthKey)}. Add or import transactions to generate spending insights.`
    );
  } else {
    if (highestCategory) {
      narrativeInsights.push(
        `${highestCategory.category} is your highest spending category this month at ${formatINR(highestCategory.amount)} (${highestCategory.percentage.toFixed(1)}% of total expenses).`
      );
    }

    narrativeInsights.push(
      `Your average daily spending is ${formatINR(Math.round(averageDailyExpenditure))} across ${daysConsidered} ${daysConsidered === 1 ? 'day' : 'days'} in ${formatMonthLabel(monthKey)}.`
    );

    if (monthlyDiffPct !== null) {
      const direction = monthlyDiffPct >= 0 ? 'more' : 'less';
      narrativeInsights.push(
        `Overall spending is ${Math.abs(monthlyDiffPct).toFixed(0)}% ${direction} (${formatINR(totalMonthlyExpenditure)}) compared with ${formatMonthLabel(prevMonthKey)} (${formatINR(previousMonthExpenditure)}).`
      );
    }

    // Highlight notable category-level MoM shift
    const notableShift = categoryComparisons.find(
      (c) => c.pctChange !== null && Math.abs(c.pctChange) >= 15 && Math.max(c.current, c.previous) >= 300
    );
    if (notableShift && notableShift.pctChange !== null) {
      const dir = notableShift.pctChange > 0 ? 'more' : 'less';
      narrativeInsights.push(
        `You spent ${Math.abs(notableShift.pctChange).toFixed(0)}% ${dir} on ${notableShift.category} this month (${formatINR(notableShift.current)}) compared with ${formatMonthLabel(prevMonthKey)} (${formatINR(notableShift.previous)}).`
      );
    }

    // Budget utilization insight
    const budgetProgress = getBudgetProgressList(transactions, budgets, monthKey);
    const highestUsedBudget = budgetProgress.find(
      (b) => b.budget.category !== 'Overall' && b.percentage >= 75
    );
    if (highestUsedBudget) {
      narrativeInsights.push(
        `You have used ${highestUsedBudget.percentage.toFixed(0)}% of your ${highestUsedBudget.budget.category} budget (${formatINR(highestUsedBudget.spent)} of ${formatINR(highestUsedBudget.budget.monthlyLimit)}).`
      );
    } else if (defaultMonthlyBudget > 0) {
      const overallLimit = getOverallBudgetLimit(budgets, monthKey, defaultMonthlyBudget);
      const pct = overallLimit > 0 ? (totalMonthlyExpenditure / overallLimit) * 100 : 0;
      narrativeInsights.push(
        `You have utilized ${pct.toFixed(0)}% of your ${formatINR(overallLimit)} monthly overall budget.`
      );
    }

    if (totalMonthlyIncome > 0) {
      if (savingsEstimate >= 0) {
        narrativeInsights.push(
          `Estimated savings for ${formatMonthLabel(monthKey)} stand at ${formatINR(savingsEstimate)} (${savingsRate?.toFixed(1)}% of income).`
        );
      } else {
        narrativeInsights.push(
          `Expenses exceed income by ${formatINR(Math.abs(savingsEstimate))} in ${formatMonthLabel(monthKey)}.`
        );
      }
    }
  }

  return {
    totalMonthlyExpenditure,
    totalMonthlyIncome,
    savingsEstimate,
    savingsRate,
    highestCategory,
    lowestCategory,
    averageDailyExpenditure,
    daysConsidered,
    highestTransaction,
    previousMonthExpenditure,
    monthlyDiffAmount,
    monthlyDiffPct,
    categoryComparisons,
    narrativeInsights,
  };
}
