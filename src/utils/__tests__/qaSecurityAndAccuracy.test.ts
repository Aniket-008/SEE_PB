import { describe, expect, it } from 'vitest';
import {
  calculateMonthlySummary,
  generateAnalyticsReport,
  getBudgetProgressList,
  getCategoryBreakdown,
} from '../analytics';
import { categorizeTransaction } from '../categorizer';
import { transactionsToCsv } from '../csvParser';
import { parseSingleSms } from '../smsParser';
import { checkSupabaseConnection, isSupabaseConfigured } from '../supabase';

describe('QA: Security, Env Guard, CSV Sanitization & Financial Accuracy', () => {
  it('handles missing or empty Supabase publishable key gracefully without throwing', async () => {
    // In test environment without VITE_SUPABASE_PUBLISHABLE_KEY configured, health check must not throw
    const health = await checkSupabaseConnection();
    expect(typeof health.ok).toBe('boolean');
    expect(typeof health.message).toBe('string');
    if (!isSupabaseConfigured) {
      expect(health.ok).toBe(false);
      expect(health.configured).toBe(false);
    }
  });

  it('sanitizes formula-like cells in CSV exports against spreadsheet injection', () => {
    const csv = transactionsToCsv([
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: '=CMD|calc',
        amount: 100,
        date: '2026-12-10',
        type: 'expense',
        category: 'Others',
        paymentMethod: 'UPI',
        description: '+SUM(A1:A2)',
        source: 'manual',
        categorizationMethod: 'manual',
        createdAt: '2026-12-10T10:00:00Z',
      },
    ]);

    expect(csv).toContain("'=CMD|calc");
    expect(csv).toContain("'+SUM(A1:A2)");
  });

  it('handles refunds accurately as Cashback & Refunds income without distorting expense totals', () => {
    const smsRefund = parseSingleSms(
      'Your A/c XX1234 is credited with Rs.350.00 on 10-12-2026 for refund from Amazon.'
    );
    expect(smsRefund.type).toBe('income');
    expect(smsRefund.amount).toBe(350);

    const autoRefund = categorizeTransaction('Amazon Refund', 'order reversal', 'income');
    expect(autoRefund.category).toBe('Cashback & Refunds');

    const txs = [
      {
        id: 't1',
        title: 'Amazon',
        amount: 2000,
        date: '2026-12-05',
        type: 'expense' as const,
        category: 'Shopping' as const,
        paymentMethod: 'Credit Card' as const,
        description: 'Order',
        source: 'manual' as const,
        categorizationMethod: 'automatic' as const,
        createdAt: '2026-12-05T10:00:00Z',
      },
      {
        id: 't2',
        title: 'Amazon Refund',
        amount: 500,
        date: '2026-12-08',
        type: 'income' as const,
        category: 'Cashback & Refunds' as const,
        paymentMethod: 'Credit Card' as const,
        description: 'Partial refund',
        source: 'manual' as const,
        categorizationMethod: 'automatic' as const,
        createdAt: '2026-12-08T10:00:00Z',
      },
    ];

    const summary = calculateMonthlySummary(txs, [], '2026-12', 5000);
    expect(summary.totalExpenses).toBe(2000);
    expect(summary.totalIncome).toBe(500);
    expect(summary.remainingBudget).toBe(3000);
    expect(summary.savings).toBe(-1500);

    const breakdown = getCategoryBreakdown(txs, '2026-12');
    const totalPct = breakdown.reduce((sum, item) => sum + item.percentage, 0);
    expect(Math.round(totalPct)).toBe(100);

    const budgets = [
      { id: 'b1', category: 'Overall' as const, monthlyLimit: 1500, month: '2026-12' },
    ];
    const progress = getBudgetProgressList(txs, budgets, '2026-12');
    expect(progress[0].status).toBe('exceeded');

    const report = generateAnalyticsReport(txs, budgets, '2026-12', 1500);
    expect(report.totalMonthlyExpenditure).toBe(2000);
    expect(report.totalMonthlyIncome).toBe(500);
  });
});
