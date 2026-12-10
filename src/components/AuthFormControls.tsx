import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';

interface PasswordInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  error,
  hint,
  disabled = false,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 disabled:opacity-60 dark:bg-[#091E19] dark:text-white ${
            error
              ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
              : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#607080] transition-colors hover:bg-[#F3F8F5] hover:text-[#101D35] dark:text-[#8EB0A3] dark:hover:bg-[#16372F] dark:hover:text-white"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error ? (
        <p className="mt-1 text-xs font-medium text-[#F04450]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-[#607080] dark:text-[#8EB0A3]">{hint}</p>
      ) : null}
    </div>
  );
};

interface AuthAlertProps {
  type: 'error' | 'success';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
}

export const AuthAlert: React.FC<AuthAlertProps> = ({
  type,
  message,
  actionLabel,
  onAction,
  actionLoading = false,
}) => {
  const isError = type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium leading-relaxed ${
        isError
          ? 'border-[#FACCD2] bg-[#FDECEF] text-[#911C26] dark:border-[#5C2229] dark:bg-[#3A171C]/70 dark:text-[#FFB3B9]'
          : 'border-[#C2EBDA] bg-[#E8F8F1] text-[#003F35] dark:border-[#1E5446] dark:bg-[#123B31] dark:text-[#DDF5EB]'
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F04450]" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#049B70]" />
      )}
      <div className="flex-1">
        <p>{message}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={actionLoading}
            className="mt-1.5 inline-flex items-center gap-1.5 font-bold text-[#00866A] underline hover:text-[#079B78] disabled:opacity-60 dark:text-[#66E3C2]"
          >
            {actionLoading && <Loader2 className="h-3 w-3 animate-spin" />}
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
};

interface GoogleOAuthButtonProps {
  label?: string;
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export const GoogleOAuthButton: React.FC<GoogleOAuthButtonProps> = ({
  label = 'Continue with Google',
  loading,
  disabled = false,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading || disabled}
    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#DCEAE2] bg-white px-4 py-2.5 text-sm font-semibold text-[#101D35] shadow-2xs transition-colors hover:bg-[#F7FAF8] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:text-white dark:hover:bg-[#123B31]"
  >
    {loading ? (
      <Loader2 className="h-4 w-4 animate-spin text-[#00866A]" />
    ) : (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
    )}
    <span>{label}</span>
  </button>
);
