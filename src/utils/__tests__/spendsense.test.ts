import { describe, expect, it } from 'vitest';
import { categorizeTransaction } from '../categorizer';
import {
  inferColumnMapping,
  parseCsvFileContent,
  previewRowsToTransactions,
  processCsvRows,
  transactionsToCsv,
} from '../csvParser';
import { parseMultipleSms, parseSingleSms } from '../smsParser';
import { format } from 'date-fns';
import {
  calculateMonthlySummary,
  generateAnalyticsReport,
  getBudgetProgressList,
  getCategoryBreakdown,
  getDashboardSmartInsight,
  getSmartAlerts,
} from '../analytics';
import { createDemoBudgets, createDemoTransactions } from '../demoData';
import { Budget, Transaction } from '../../types/finance';

describe('Rule-based Automatic Categorization Engine', () => {
  it('categorizes known Indian merchants accurately', () => {
    expect(categorizeTransaction('Swiggy', '', 'expense').category).toBe('Food & Dining');
    expect(categorizeTransaction('Zomato', 'dinner', 'expense').category).toBe('Food & Dining');
    expect(categorizeTransaction('Uber', 'cab ride', 'expense').category).toBe('Transportation');
    expect(categorizeTransaction('Amazon', 'usb hub', 'expense').category).toBe('Shopping');
    expect(categorizeTransaction('Netflix', '', 'expense').category).toBe('Entertainment');
    expect(categorizeTransaction('BESCOM Electricity', '', 'expense').category).toBe('Bills & Utilities');
    expect(categorizeTransaction('College Tuition Fee', '', 'expense').category).toBe('Education');
    expect(categorizeTransaction('Apollo Pharmacy', '', 'expense').category).toBe('Healthcare');
    expect(categorizeTransaction('IRCTC Train Ticket', '', 'expense').category).toBe('Travel');
    expect(categorizeTransaction('Zepto', '', 'expense').category).toBe('Groceries');
    expect(categorizeTransaction('Blinkit', '', 'expense').category).toBe('Groceries');
  });

  it('assigns Uncategorized when no rule matches instead of guessing', () => {
    const res = categorizeTransaction('Ramesh General Store 442', 'misc payment', 'expense');
    expect(res.category).toBe('Uncategorized');
    expect(res.confidence).toBe('none');
  });
});

describe('UPI / Bank SMS Parser', () => {
  it('extracts full details from standard bank debit SMS', () => {
    const parsed = parseSingleSms(
      'Your A/c XX1234 is debited by Rs.250.00 on 10-12-2026 for UPI payment to Zomato.'
    );
    expect(parsed.amount).toBe(250);
    expect(parsed.type).toBe('expense');
    expect(parsed.date).toBe('2026-12-10');
    expect(parsed.paymentMethod).toBe('UPI');
    expect(parsed.merchant).toBe('Zomato');
    expect(parsed.category).toBe('Food & Dining');
    expect(parsed.status).toBe('ready');
  });

  it('does not invent missing date when SMS omits date', () => {
    const parsed = parseSingleSms('UPI payment of INR 500 to Uber successful.');
    expect(parsed.amount).toBe(500);
    expect(parsed.type).toBe('expense');
    expect(parsed.merchant).toBe('Uber');
    expect(parsed.paymentMethod).toBe('UPI');
    expect(parsed.date).toBeNull();
    expect(parsed.category).toBe('Transportation');
    expect(parsed.status).toBe('needs_review');
  });

  it('parses debit card SMS with DD-MMM-YYYY date', () => {
    const parsed = parseSingleSms(
      'Rs.1200 spent on your debit card at Amazon on 10-Dec-2026.'
    );
    expect(parsed.amount).toBe(1200);
    expect(parsed.type).toBe('expense');
    expect(parsed.paymentMethod).toBe('Debit Card');
    expect(parsed.merchant).toBe('Amazon');
    expect(parsed.date).toBe('2026-12-10');
    expect(parsed.category).toBe('Shopping');
  });

  it('parses credit SMS without inventing merchant or method', () => {
    const parsed = parseSingleSms('Your account has been credited with Rs.5000.');
    expect(parsed.amount).toBe(5000);
    expect(parsed.type).toBe('income');
    expect(parsed.merchant).toBe('');
    expect(parsed.date).toBeNull();
    expect(parsed.status).toBe('needs_review');
  });

  it('flags unrecognized messages cleanly and supports multi-line paste', () => {
    const drafts = parseMultipleSms(
      'Your A/c XX1234 is debited by Rs.250.00 on 10-12-2026 for UPI payment to Zomato.\nRandom hello message'
    );
    expect(drafts).toHaveLength(2);
    expect(drafts[0].status).toBe('ready');
    expect(drafts[1].status).toBe('unrecognized');
    expect(drafts[1].selected).toBe(false);
  });
});

describe('CSV Statement Parser & Duplicate Detection', () => {
  it('handles empty CSV safely', () => {
    const res = parseCsvFileContent('   ');
    expect(res.error).toBeTruthy();
  });

  it('parses valid, invalid, and duplicate rows accurately', () => {
    const csv = `Txn Date,Narration,Debit,Credit,Payment Mode
10-12-2026,UPI/SWIGGY/111 Lunch,500.00,,UPI
bad-date,UPI/UBER/222,300.00,,UPI
10-12-2026,UPI/SWIGGY/111 Lunch,500.00,,UPI
09-12-2026,NEFT/SALARY CREDIT,,25000.00,Net Banking`;

    const raw = parseCsvFileContent(csv);
    expect(raw.error).toBeNull();
    const mapping = inferColumnMapping(raw.headers);
    const summary = processCsvRows(raw.rows, mapping, []);

    expect(summary.totalRows).toBe(4);
    expect(summary.validCount).toBe(2);
    expect(summary.duplicateCount).toBe(1);
    expect(summary.invalidCount).toBe(1);

    const imported = previewRowsToTransactions(summary.rows);
    expect(imported).toHaveLength(2);
    expect(imported[0].category).toBe('Food & Dining');
    expect(imported[1].type).toBe('income');

    // Re-running with existing transactions marks them all as duplicates
    const secondPass = processCsvRows(raw.rows, mapping, imported);
    expect(secondPass.validCount).toBe(0);
    expect(secondPass.duplicateCount).toBe(3);

    // Export CSV round-trip contains imported titles
    const exported = transactionsToCsv(imported);
    expect(exported).toContain('Swiggy');
    expect(exported).toContain('25000');
  });
});

describe('Budgets, Smart Alerts & Analytics', () => {
  const sampleTxs: Transaction[] = [
    {
      id: 't1',
      title: 'Swiggy',
      amount: 1700,
      date: '2026-12-05',
      type: 'expense',
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      description: 'Food order',
      source: 'manual',
      categorizationMethod: 'automatic',
      createdAt: '2026-12-05T10:00:00Z',
    },
    {
      id: 't2',
      title: 'Zomato',
      amount: 500,
      date: '2026-12-08',
      type: 'expense',
      category: 'Food & Dining',
      paymentMethod: 'UPI',
      description: 'Dinner',
      source: 'manual',
      categorizationMethod: 'automatic',
      createdAt: '2026-12-08T10:00:00Z',
    },
    {
      id: 't3',
      title: 'Stipend',
      amount: 10000,
      date: '2026-12-01',
      type: 'income',
      category: 'Salary & Stipend',
      paymentMethod: 'Net Banking',
      description: 'Stipend',
      source: 'manual',
      categorizationMethod: 'automatic',
      createdAt: '2026-12-01T10:00:00Z',
    },
  ];

  const sampleBudgets: Budget[] = [
    {
      id: 'b1',
      category: 'Food & Dining',
      monthlyLimit: 2000,
      month: '2026-12',
    },
  ];

  it('triggers exceeded alert when spending crosses 100% of category budget', () => {
    const progress = getBudgetProgressList(sampleTxs, sampleBudgets, '2026-12');
    expect(progress[0].spent).toBe(2200);
    expect(progress[0].percentage).toBe(110);
    expect(progress[0].status).toBe('exceeded');

    const alerts = getSmartAlerts(sampleTxs, sampleBudgets, '2026-12', 18000);
    expect(alerts.some((a) => a.severity === 'danger')).toBe(true);
  });

  it('calculates monthly summary and insights from real transactions', () => {
    const summary = calculateMonthlySummary(sampleTxs, sampleBudgets, '2026-12', 18000);
    expect(summary.totalExpenses).toBe(2200);
    expect(summary.totalIncome).toBe(10000);
    expect(summary.savings).toBe(7800);

    const report = generateAnalyticsReport(sampleTxs, sampleBudgets, '2026-12', 18000);
    expect(report.highestCategory?.category).toBe('Food & Dining');
    expect(report.highestTransaction?.id).toBe('t1');
    expect(report.narrativeInsights.length).toBeGreaterThan(0);
  });

  it('produces exact calibrated demo figures and consistent category totals', () => {
    const currentMonth = format(new Date(), 'yyyy-MM');
    const demoTxs = createDemoTransactions();
    const demoBudgets = createDemoBudgets(currentMonth);

    const summary = calculateMonthlySummary(demoTxs, demoBudgets, currentMonth, 25000);
    expect(summary.totalExpenses).toBe(18450);
    expect(summary.totalIncome).toBe(35000);
    expect(summary.overallBudgetLimit).toBe(25000);
    expect(summary.remainingBudget).toBe(6550);
    expect(summary.totalTransactions).toBe(28);

    const breakdown = getCategoryBreakdown(demoTxs, currentMonth);
    const byCat = Object.fromEntries(breakdown.map((b) => [b.category, b.amount]));
    expect(byCat['Food & Dining']).toBe(5904);
    expect(byCat['Shopping']).toBe(5166);
    expect(byCat['Transportation']).toBe(3321);
    expect(byCat['Bills & Utilities']).toBe(1845);
    expect(byCat['Entertainment']).toBe(1292);
    expect(byCat['Others']).toBe(922);

    const insight = getDashboardSmartInsight(demoTxs, demoBudgets, currentMonth, 25000);
    expect(insight?.message).toContain('25% more on shopping');
  });
});
