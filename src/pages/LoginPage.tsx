import React, { useState } from 'react';
import { Loader2, LogIn } from 'lucide-react';
import {
  AuthAlert,
  GoogleOAuthButton,
  PasswordInput,
} from '../components/AuthFormControls';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export type AuthPageView = 'login' | 'signup' | 'forgot' | 'reset';

interface LoginPageProps {
  onNavigate: (view: AuthPageView) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const {
    signIn,
    signInWithGoogle,
    resendVerificationEmail,
    authError,
    clearAuthError,
    isConfigured,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const displayedError = statusError || authError;
  const isUnconfirmedEmail = Boolean(
    displayedError &&
      /email not confirmed|not confirmed/i.test(displayedError)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    clearAuthError();

    const nextErrors: Record<string, string> = {};
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const { error } = await signIn({ email, password });
    setSubmitting(false);

    if (error) {
      setStatusError(error);
    }
  };

  const handleGoogleSignIn = async () => {
    setStatusError(null);
    setStatusSuccess(null);
    clearAuthError();
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    if (error) {
      setGoogleLoading(false);
      setStatusError(error);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      setStatusError('Enter your email address above to resend the verification link.');
      return;
    }
    setResending(true);
    const { error } = await resendVerificationEmail(email);
    setResending(false);
    if (error) {
      setStatusError(error);
    } else {
      setStatusError(null);
      setStatusSuccess(
        `Verification email sent to ${email.trim()}. Please check your inbox and spam folder.`
      );
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your SpendSense finances and monthly budgets."
    >
      <div className="space-y-4">
        {displayedError && (
          <AuthAlert
            type="error"
            message={displayedError}
            actionLabel={
              isUnconfirmedEmail ? 'Resend verification email' : undefined
            }
            onAction={isUnconfirmedEmail ? handleResendVerification : undefined}
            actionLoading={resending}
          />
        )}

        {statusSuccess && <AuthAlert type="success" message={statusSuccess} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }));
                }
              }}
              placeholder="name@example.com"
              autoComplete="email"
              disabled={submitting || googleLoading}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 disabled:opacity-60 dark:bg-[#091E19] dark:text-white ${
                fieldErrors.email
                  ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                  : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs font-medium text-[#F04450]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <PasswordInput
              id="login-password"
              label="Password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                }
              }}
              autoComplete="current-password"
              error={fieldErrors.password}
              disabled={submitting || googleLoading}
            />
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  onNavigate('forgot');
                }}
                className="text-xs font-semibold text-[#00866A] hover:underline dark:text-[#66E3C2]"
              >
                Forgot password?
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || googleLoading || !isConfigured}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.24)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#EDF5F0] dark:border-[#16372F]" />
          </div>
          <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-wider">
            <span className="bg-white px-2.5 text-[#607080] dark:bg-[#0E2922] dark:text-[#8EB0A3]">
              or
            </span>
          </div>
        </div>

        <GoogleOAuthButton
          label="Continue with Google"
          loading={googleLoading}
          disabled={submitting || !isConfigured}
          onClick={handleGoogleSignIn}
        />

        <p className="pt-2 text-center text-xs font-medium text-[#607080] dark:text-[#8EB0A3]">
          New to SpendSense?{' '}
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              onNavigate('signup');
            }}
            className="font-bold text-[#00866A] hover:underline dark:text-[#66E3C2]"
          >
            Create an account
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
