import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { transactionsToCsv } from '../utils/csvParser';
import { formatINR } from '../utils/formatters';

export const SettingsPage: React.FC = () => {
  const {
    displayName: authDisplayName,
    email: authEmail,
    signOut,
  } = useAuth();
  const {
    transactions,
    budgets,
    settings,
    selectedMonth,
    hasDemoData,
    mutating,
    updateSettings,
    upsertBudget,
    loadDemoData,
    clearDemoData,
    clearAllData,
    showToast,
  } = useFinance();

  const [displayName, setDisplayName] = useState(
    authDisplayName || settings.displayName
  );
  const [email, setEmail] = useState(authEmail || settings.email);
  const [monthlyBudgetPref, setMonthlyBudgetPref] = useState(
    String(settings.monthlyBudgetPreference)
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  useEffect(() => {
    setDisplayName(authDisplayName || settings.displayName);
    setEmail(authEmail || settings.email);
    setMonthlyBudgetPref(String(settings.monthlyBudgetPreference));
  }, [
    authDisplayName,
    authEmail,
    settings.displayName,
    settings.email,
    settings.monthlyBudgetPreference,
  ]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPrefs) return;
    const trimmedName = displayName.trim() || authDisplayName || 'User';
    const resolvedEmail = authEmail || email.trim();
    const parsedBudget = parseFloat(monthlyBudgetPref);
    if (Number.isNaN(parsedBudget) || parsedBudget <= 0) {
      showToast('Monthly budget preference must be greater than ₹0.', 'error');
      return;
    }

    const roundedBudget = Math.round(parsedBudget * 100) / 100;
    setSavingPrefs(true);
    const settingsOk = await updateSettings({
      displayName: trimmedName,
      email: resolvedEmail,
      monthlyBudgetPreference: roundedBudget,
    });
    const budgetOk = settingsOk
      ? await upsertBudget({
          category: 'Overall',
          monthlyLimit: roundedBudget,
          month: selectedMonth,
        })
      : false;
    setSavingPrefs(false);

    if (settingsOk && budgetOk) {
      showToast('Profile and budget preferences saved.', 'success');
    }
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

  const handleLoadDemo = async () => {
    const ok = await loadDemoData();
    if (ok) {
      showToast('Loaded realistic Indian personal finance demo data.', 'success');
    }
  };

  const handleClearDemoOnly = async () => {
    const ok = await clearDemoData();
    if (ok) {
      showToast('Cleared sample demo transactions. Your own entries remain intact.', 'info');
    }
  };

  const handleConfirmClearAll = async () => {
    const ok = await clearAllData();
    if (ok) {
      setConfirmClearAllOpen(false);
      showToast('All application transactions and budgets have been cleared.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-white">
            Settings
          </h1>
          <p className="mt-0.5 text-[13px] font-medium text-[#607080] dark:text-[#8EB0A3]">
            Manage your profile, currency preferences, default budget, and local data.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex h-10 items-center gap-1.5 self-start rounded-xl border border-[#FACCD2] bg-[#FDECEF] px-4 text-xs font-semibold text-[#B92430] transition-colors hover:bg-[#FADADF] dark:border-[#5C2229] dark:bg-[#3A171C]/70 dark:text-[#FFB3B9]"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* User & Budget Preferences */}
      <section className="ss-card rounded-[20px] p-6">
        <h2 className="font-display text-base font-bold text-[#101D35] dark:text-white">
          Profile &amp; Budget Preferences
        </h2>
        <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
          Updates your sidebar profile, welcome greeting, and default monthly spending limit.
        </p>

        <form onSubmit={handleSavePreferences} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-[#DCEAE2] bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                disabled
                className="w-full rounded-xl border border-[#DCEAE2] bg-[#F3F8F5] px-3.5 py-2.5 text-sm font-medium text-[#607080] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#8EB0A3]"
              />
              <p className="mt-1 text-[11px] text-[#607080] dark:text-[#8EB0A3]">
                Managed by your Supabase Auth account.
              </p>
            </div>

            <div>
              <label
                htmlFor="settings-currency"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Currency
              </label>
              <input
                id="settings-currency"
                type="text"
                value="₹ INR (Indian Rupee)"
                disabled
                className="w-full rounded-xl border border-[#DCEAE2] bg-[#F3F8F5] px-3.5 py-2.5 text-sm font-semibold text-[#607080] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#8EB0A3]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-budget"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Monthly Overall Budget Preference (₹)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-[#607080]">
                  ₹
                </span>
                <input
                  id="settings-budget"
                  type="number"
                  min="1"
                  step="100"
                  value={monthlyBudgetPref}
                  onChange={(e) => setMonthlyBudgetPref(e.target.value)}
                  className="w-full rounded-xl border border-[#DCEAE2] bg-white py-2.5 pr-3.5 pl-8 text-sm font-semibold tabular-nums text-[#101D35] outline-none focus:border-[#079B78] focus:ring-2 focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#607080] dark:text-[#8EB0A3]">
                Current default: {formatINR(settings.monthlyBudgetPreference)}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingPrefs}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.2)] transition-colors hover:bg-[#079B78] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </section>

      {/* Data Management */}
      <section className="ss-card rounded-[20px] p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#101D35] dark:text-white">
              Data &amp; Storage Management
            </h2>
            <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
              Currently storing {transactions.length} transactions and {budgets.length} budgets in Supabase PostgreSQL.
            </p>
          </div>
          <Database className="h-5 w-5 text-[#00866A] dark:text-[#13A984]" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center justify-between rounded-2xl border border-[#DCEAE2] bg-[#FCFEFD] p-4 text-left transition-colors hover:border-[#079B78] hover:bg-[#E8F8F1]/60 dark:border-[#1C4238] dark:bg-[#091E19] dark:hover:bg-[#123B31]"
          >
            <div>
              <p className="text-sm font-bold text-[#101D35] dark:text-white">
                Export Transactions as CSV
              </p>
              <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
                Download all saved records ({transactions.length})
              </p>
            </div>
            <Download className="h-5 w-5 shrink-0 text-[#00866A] dark:text-[#13A984]" />
          </button>

          {/* Load Demo Data */}
          <button
            type="button"
            disabled={mutating}
            onClick={() => void handleLoadDemo()}
            className="flex items-center justify-between rounded-2xl border border-[#DCEAE2] bg-[#FCFEFD] p-4 text-left transition-colors hover:border-[#3195F2] hover:bg-[#EAF4FF]/60 disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:hover:bg-[#122A42]"
          >
            <div>
              <p className="text-sm font-bold text-[#101D35] dark:text-white">
                Load Demo Data
              </p>
              <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
                Populate calibrated Indian sample data
              </p>
            </div>
            <RefreshCw className="h-5 w-5 shrink-0 text-[#3195F2]" />
          </button>

          {/* Clear Demo Data Only */}
          {hasDemoData && (
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleClearDemoOnly()}
              className="flex items-center justify-between rounded-2xl border border-[#FFE0B5] bg-[#FFF4E5]/60 p-4 text-left transition-colors hover:bg-[#FFF4E5] disabled:opacity-60 dark:border-[#5C4118] dark:bg-[#3A2810]/40"
            >
              <div>
                <p className="text-sm font-bold text-[#9E5600] dark:text-[#FFC343]">
                  Remove Demo Records Only
                </p>
                <p className="mt-0.5 text-xs text-[#B86300] dark:text-[#FFD685]">
                  Keep manual, CSV, and SMS transactions
                </p>
              </div>
              <Trash2 className="h-5 w-5 shrink-0 text-[#FFA32A]" />
            </button>
          )}

          {/* Clear All Data */}
          <button
            type="button"
            disabled={mutating}
            onClick={() => setConfirmClearAllOpen(true)}
            className="flex items-center justify-between rounded-2xl border border-[#FACCD2] bg-[#FDECEF]/60 p-4 text-left transition-colors hover:bg-[#FDECEF] disabled:opacity-60 dark:border-[#5C2229] dark:bg-[#3A171C]/50"
          >
            <div>
              <p className="text-sm font-bold text-[#B92430] dark:text-[#FF7A84]">
                Clear All Application Data
              </p>
              <p className="mt-0.5 text-xs text-[#F04450]">
                Permanently erase all transactions and budgets
              </p>
            </div>
            <Trash2 className="h-5 w-5 shrink-0 text-[#F04450]" />
          </button>
        </div>
      </section>

      {/* Privacy & Architecture Transparency Note */}
      <section className="rounded-[20px] border border-[#C2EBDA] bg-[#E8F8F1] p-5 dark:border-[#1E5446] dark:bg-[#123B31]">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#00866A] dark:text-[#66E3C2]" />
          <div className="space-y-1.5 text-xs leading-relaxed text-[#23364A] dark:text-[#D2E5DD]">
            <p className="font-bold text-[#003F35] dark:text-white">
              Privacy &amp; Categorization Transparency
            </p>
            <p>
              All financial data, budgets, and profiles in SpendSense are stored securely in{' '}
              <strong>Supabase PostgreSQL</strong> with Row Level Security so only your authenticated account can access your records. SpendSense never requests bank logins, OTPs, or PINs.
            </p>
            <p>
              Automatic categorization uses a transparent, deterministic{' '}
              <strong>rule-based keyword engine</strong>. Unmatched entries are safely marked{' '}
              <strong>Uncategorized</strong> so you can classify them manually.
            </p>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearAllOpen}
        title="Clear all application data?"
        description="This will permanently delete all transactions (manual, imported, and demo) and all monthly budgets stored in your account. This action cannot be undone."
        confirmLabel={mutating ? 'Clearing...' : 'Yes, Clear All Data'}
        onConfirm={() => void handleConfirmClearAll()}
        onCancel={() => {
          if (!mutating) setConfirmClearAllOpen(false);
        }}
      />
    </div>
  );
};
