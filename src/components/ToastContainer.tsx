import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFinance();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const styles = {
          success:
            'border-[#C2EBDA] bg-white text-[#101D35] dark:border-[#1E5446] dark:bg-[#0E2922] dark:text-white',
          error:
            'border-[#FACCD2] bg-white text-[#101D35] dark:border-[#5C2229] dark:bg-[#0E2922] dark:text-white',
          warning:
            'border-[#FFE0B5] bg-white text-[#101D35] dark:border-[#5C4118] dark:bg-[#0E2922] dark:text-white',
          info: 'border-[#CBE3FD] bg-white text-[#101D35] dark:border-[#1D4063] dark:bg-[#0E2922] dark:text-white',
        }[toast.type];

        const Icon = {
          success: CheckCircle2,
          error: AlertCircle,
          warning: AlertTriangle,
          info: Info,
        }[toast.type];

        const iconColor = {
          success: 'text-[#049B70]',
          error: 'text-[#F04450]',
          warning: 'text-[#FFA32A]',
          info: 'text-[#3195F2]',
        }[toast.type];

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl ${styles}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
            <p className="flex-1 text-xs font-semibold leading-relaxed">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-0.5 text-[#607080] hover:bg-[#F3F8F5] hover:text-[#101D35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
