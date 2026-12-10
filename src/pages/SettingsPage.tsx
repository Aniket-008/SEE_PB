import React, { useState } from 'react';
import {
  Database,
  Download,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useFinance } from '../context/FinanceContext';
import { transactionsToCsv } from '../utils/csvParser';
import { formatINR } from '../utils/formatters';

export const SettingsPage: React.FC = () => {
  const {
    transactions,
    budgets,
    settings,
    selectedMonth,
    hasDemoData,
    updateSettings,
    upsertBudget,
    loadDemoData,
    clearDemoData,
    clearAllData,
    showToast,
  } = useFinance();

  const [displayName, setDisplayName] = useState(settings.displayName);
  const [monthlyBudgetPref, setMonthlyBudgetPref] = useState(
    String(settings.monthlyBudgetPreference)
  );
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = displayName.trim() || 'User';
    const parsedBudget = parseFloat(monthlyBudgetPref);
    if (Number.isNaN(parsedBudget) || parsedBudget <= 0) {
      showToast('Monthly budget preference must be greater than ₹0.', 'error');
      return;
    }

    const roundedBudget = Math.round(parsedBudget * 100) / 100;
    updateSettings({
      displayName: trimmedName,
      monthlyBudgetPreference: roundedBudget,
    });
    upsertBudget({
      category: 'Overall',
      monthlyLimit: roundedBudget,
      month: selectedMonth,
    });
    showToast('Settings saved and overall monthly budget updated.', 'success');
  };

  const handleExportCsv = () => {
    if (transactions.length === 0) {
      showToast('No transactions available to export.', 'warning');
      return;
    }
    const csvContent = transactionsToCsv(transactions);
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendsense-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${transactions.length} transactions to CSV.`, 'success');
  };

  const handleLoadDemo = () => {
    loadDemoData();
    showToast('Loaded realistic Indian personal finance demo data.', 'success');
  };

  const handleClearDemoOnly = () => {
    clearDemoData();
    showToast('Cleared sample demo transactions. Your own entries remain intact.', 'info');
  };

  const handleConfirmClearAll = () => {
    clearAllData();
    setConfirmClearAllOpen(false);
    showToast('All application transactions and budgets have been cleared.', 'info');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* User & Budget Preferences */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Profile & Budget Preferences
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Customize your display name and default monthly spending limit.
        </p>

        <form onSubmit={handleSavePreferences} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label
                htmlFor="settings-currency"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Currency
              </label>
              <input
                id="settings-currency"
                type="text"
                value="₹ INR (Indian Rupee)"
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-budget"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Monthly Overall Budget Preference (₹)
            </label>
            <div className="relative max-w-xs">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-slate-500">
                ₹
              </span>
              <input
                id="settings-budget"
                type="number"
                min="1"
                step="100"
                value={monthlyBudgetPref}
                onChange={(e) => setMonthlyBudgetPref(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2.5 pr-3.5 pl-8 text-sm font-medium tabular-nums text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Current default: {formatINR(settings.monthlyBudgetPreference)}
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <Save className="h-4 w-4" />
              Save Preferences
            </button>
          </div>
        </form>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Data & Storage Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Currently storing {transactions.length} transactions and {budgets.length} budgets in LocalStorage.
            </p>
          </div>
          <Database className="h-5 w-5 text-slate-400" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Export Transactions as CSV
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Download all saved records ({transactions.length})
              </p>
            </div>
            <Download className="h-5 w-5 shrink-0 text-emerald-600" />
          </button>

          {/* Load Demo Data */}
          <button
            type="button"
            onClick={handleLoadDemo}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/40"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Load Demo Data
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Populate realistic 6-month Indian sample data
              </p>
            </div>
            <RefreshCw className="h-5 w-5 shrink-0 text-sky-600" />
          </button>

          {/* Clear Demo Data Only */}
          {hasDemoData && (
            <button
              type="button"
              onClick={handleClearDemoOnly}
              className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-left transition-colors hover:bg-amber-50"
            >
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  Remove Demo Records Only
                </p>
                <p className="mt-0.5 text-xs text-amber-700">
                  Keep manual, CSV, and SMS transactions
                </p>
              </div>
              <Trash2 className="h-5 w-5 shrink-0 text-amber-600" />
            </button>
          )}

          {/* Clear All Data */}
          <button
            type="button"
            onClick={() => setConfirmClearAllOpen(true)}
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/40 p-4 text-left transition-colors hover:bg-red-50"
          >
            <div>
              <p className="text-sm font-semibold text-red-800">
                Clear All Application Data
              </p>
              <p className="mt-0.5 text-xs text-red-600">
                Permanently erase all transactions and budgets
              </p>
            </div>
            <Trash2 className="h-5 w-5 shrink-0 text-red-600" />
          </button>
        </div>
      </section>

      {/* Privacy & Architecture Transparency Note */}
      <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="space-y-1.5 text-xs leading-relaxed text-emerald-950">
            <p className="font-semibold">
              Privacy & Categorization Transparency
            </p>
            <p>
              All financial data, budgets, and settings in this SpendSense prototype are stored exclusively in your browser&apos;s{' '}
              <strong>LocalStorage</strong>. SpendSense never requests bank logins, OTPs, or PINs, and does not send your transactions to external servers.
            </p>
            <p>
              Automatic categorization uses a transparent, deterministic{' '}
              <strong>rule-based keyword engine</strong> (not a trained external AI model). Unmatched entries are safely marked{' '}
              <strong>Uncategorized</strong> so you can classify them manually.
            </p>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearAllOpen}
        title="Clear all application data?"
        description="This will permanently delete all transactions (manual, imported, and demo) and all monthly budgets stored in your browser. This action cannot be undone."
        confirmLabel="Yes, Clear All Data"
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearAllOpen(false)}
      />
    </div>
  );
};
