import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Database,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const MigrationModal: React.FC = () => {
  const {
    pendingMigration,
    runLocalMigration,
    dismissLocalMigration,
    showToast,
  } = useFinance();

  const [includeDemo, setIncludeDemo] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pendingMigration) return null;

  const { realTransactions, demoTransactions, budgets } = pendingMigration;
  const totalSelected =
    realTransactions.length + (includeDemo ? demoTransactions.length : 0);

  const handleMigrate = async () => {
    if (migrating) return;
    setError(null);
    setMigrating(true);
    const res = await runLocalMigration(includeDemo);
    setMigrating(false);

    if (!res) {
      setError(
        'Migration could not be verified. Your browser LocalStorage records remain untouched—you can safely retry.'
      );
      return;
    }

    showToast(
      `Migrated ${res.importedTransactions} transaction${
        res.importedTransactions === 1 ? '' : 's'
      } and ${res.importedBudgets} budget${
        res.importedBudgets === 1 ? '' : 's'
      } to your Supabase account.`,
      'success'
    );
  };

  const handleSkip = () => {
    if (migrating) return;
    dismissLocalMigration();
    showToast(
      'Skipped local data migration. Your browser data remains untouched.',
      'info'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#002822]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-modal-title"
    >
      <div className="w-full max-w-lg rounded-[24px] border border-[#DCEAE2] bg-white p-6 shadow-2xl dark:border-[#1C4238] dark:bg-[#0E2922]">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDF5F0] pb-4 dark:border-[#16372F]">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F8F1] text-[#00866A] dark:bg-[#123B31] dark:text-[#66E3C2]">
              <CloudUpload className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="migration-modal-title"
                className="font-display text-lg font-bold text-[#101D35] dark:text-white"
              >
                Import Existing Browser Data?
              </h2>
              <p className="mt-0.5 text-xs text-[#607080] dark:text-[#8EB0A3]">
                We found saved SpendSense data in this browser&apos;s LocalStorage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            disabled={migrating}
            aria-label="Skip migration"
            className="rounded-xl p-1.5 text-[#607080] hover:bg-[#F3F8F5] hover:text-[#101D35] disabled:opacity-50 dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Summary counts */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#DCEAE2] bg-[#F7FAF8] p-3 text-center dark:border-[#1C4238] dark:bg-[#091E19]">
              <p className="text-[11px] font-bold uppercase text-[#607080] dark:text-[#8EB0A3]">
                Real Txns
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#101D35] tabular-nums dark:text-white">
                {realTransactions.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#DCEAE2] bg-[#F7FAF8] p-3 text-center dark:border-[#1C4238] dark:bg-[#091E19]">
              <p className="text-[11px] font-bold uppercase text-[#607080] dark:text-[#8EB0A3]">
                Demo Txns
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#FFA32A] tabular-nums">
                {demoTransactions.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#DCEAE2] bg-[#F7FAF8] p-3 text-center dark:border-[#1C4238] dark:bg-[#091E19]">
              <p className="text-[11px] font-bold uppercase text-[#607080] dark:text-[#8EB0A3]">
                Budgets
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#00866A] tabular-nums dark:text-[#66E3C2]">
                {budgets.length}
              </p>
            </div>
          </div>

          {demoTransactions.length > 0 && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#DCEAE2] bg-[#FCFEFD] p-3.5 text-xs dark:border-[#1C4238] dark:bg-[#091E19]">
              <input
                type="checkbox"
                checked={includeDemo}
                disabled={migrating}
                onChange={(e) => setIncludeDemo(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#C2EBDA] text-[#00866A] focus:ring-[#079B78]"
              />
              <div>
                <span className="font-bold text-[#101D35] dark:text-white">
                  Include {demoTransactions.length} sample demo transactions
                </span>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#607080] dark:text-[#8EB0A3]">
                  Leave unchecked to migrate only your real transactions and budgets.
                </p>
              </div>
            </label>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] p-3.5 text-xs text-[#23364A] dark:border-[#1E5446] dark:bg-[#123B31] dark:text-[#D2E5DD]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00866A] dark:text-[#66E3C2]" />
            <p className="leading-relaxed">
              Your existing records are preserved with database UUIDs and deduplicated automatically. LocalStorage copies are cleared only after Supabase confirms the migration succeeded.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#FACCD2] bg-[#FDECEF] p-3 text-xs font-medium text-[#911C26]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F04450]" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EDF5F0] pt-4 dark:border-[#16372F]">
            <button
              type="button"
              onClick={handleSkip}
              disabled={migrating}
              className="rounded-xl border border-[#DCEAE2] bg-white px-4 py-2.5 text-sm font-semibold text-[#23364A] transition-colors hover:bg-[#F3F8F5] disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#D2E5DD]"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => void handleMigrate()}
              disabled={migrating || (totalSelected === 0 && budgets.length === 0)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00866A] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.22)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {migrating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : totalSelected > 0 || budgets.length > 0 ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              {migrating
                ? 'Migrating & Verifying...'
                : `Migrate ${totalSelected} Txns & ${budgets.length} Budgets`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
