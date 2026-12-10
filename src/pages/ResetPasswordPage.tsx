import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2 } from 'lucide-react';
import { AuthAlert, PasswordInput } from '../components/AuthFormControls';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import type { AuthPageView } from './LoginPage';

interface ResetPasswordPageProps {
  onNavigate: (view: AuthPageView) => void;
}

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  onNavigate,
}) => {
  const {
    session,
    updatePassword,
    clearPasswordRecovery,
    signOut,
    isConfigured,
  } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);

    const nextErrors: Record<string, string> = {};
    if (newPassword.length < 6) {
      nextErrors.newPassword = 'New password must be at least 6 characters long.';
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const { error } = await updatePassword(newPassword);
    setSubmitting(false);

    if (error) {
      setStatusError(error);
    } else {
      setCompleted(true);
    }
  };

  const handleBackToLogin = async () => {
    clearPasswordRecovery();
    await signOut();
    onNavigate('login');
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to secure your SpendSense account."
    >
      <div className="space-y-4">
        {statusError && <AuthAlert type="error" message={statusError} />}

        {completed ? (
          <div className="space-y-4">
            <AuthAlert
              type="success"
              message="Your password has been updated successfully."
            />
            <button
              type="button"
              onClick={() => {
                clearPasswordRecovery();
                onNavigate('login');
              }}
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78]"
            >
              Continue to SpendSense
            </button>
          </div>
        ) : !session ? (
          <div className="space-y-4">
            <AuthAlert
              type="error"
              message="Your password recovery link is missing or has expired. Please request a new reset link."
            />
            <button
              type="button"
              onClick={() => {
                clearPasswordRecovery();
                onNavigate('forgot');
              }}
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78]"
            >
              Request New Recovery Link
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <PasswordInput
              id="reset-new-password"
              label="New Password"
              value={newPassword}
              onChange={(val) => {
                setNewPassword(val);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                }
              }}
              autoComplete="new-password"
              hint="Use at least 6 characters."
              error={fieldErrors.newPassword}
              disabled={submitting}
            />

            <PasswordInput
              id="reset-confirm-password"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(val) => {
                setConfirmPassword(val);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }
              }}
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.24)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>{submitting ? 'Updating password...' : 'Update Password'}</span>
            </button>
          </form>
        )}

        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={handleBackToLogin}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00866A] hover:underline dark:text-[#66E3C2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
