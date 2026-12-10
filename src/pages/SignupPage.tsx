import React, { useState } from 'react';
import { Loader2, MailCheck, UserPlus } from 'lucide-react';
import {
  AuthAlert,
  GoogleOAuthButton,
  PasswordInput,
} from '../components/AuthFormControls';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import type { AuthPageView } from './LoginPage';

interface SignupPageProps {
  onNavigate: (view: AuthPageView) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignupPage: React.FC<SignupPageProps> = ({ onNavigate }) => {
  const {
    signUp,
    signInWithGoogle,
    resendVerificationEmail,
    clearAuthError,
    isConfigured,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<
    string | null
  >(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    clearAuthError();

    const nextErrors: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters long.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const { error, needsEmailVerification } = await signUp({
      fullName,
      email,
      password,
    });
    setSubmitting(false);

    if (error) {
      setStatusError(error);
      return;
    }

    if (needsEmailVerification) {
      setVerificationPendingEmail(email.trim());
    }
  };

  const handleGoogleSignUp = async () => {
    setStatusError(null);
    clearAuthError();
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    if (error) {
      setGoogleLoading(false);
      setStatusError(error);
    }
  };

  const handleResend = async () => {
    if (!verificationPendingEmail) return;
    setResending(true);
    setStatusError(null);
    const { error } = await resendVerificationEmail(verificationPendingEmail);
    setResending(false);
    if (error) {
      setStatusError(error);
    } else {
      setStatusSuccess(
        `A new verification email was sent to ${verificationPendingEmail}.`
      );
    }
  };

  if (verificationPendingEmail) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="One quick step before opening your SpendSense workspace."
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#C2EBDA] bg-[#E8F8F1] p-5 text-center dark:border-[#1E5446] dark:bg-[#123B31]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#00866A] text-white">
              <MailCheck className="h-6 w-6" />
            </div>
            <h2 className="font-display mt-3 text-base font-bold text-[#003F35] dark:text-white">
              Check your inbox
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#23364A] dark:text-[#D2E5DD]">
              We sent a confirmation link to{' '}
              <strong className="font-bold text-[#003F35] dark:text-white">
                {verificationPendingEmail}
              </strong>
              . Click the link in that email to activate your account.
            </p>
          </div>

          {statusError && <AuthAlert type="error" message={statusError} />}
          {statusSuccess && <AuthAlert type="success" message={statusSuccess} />}

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCEAE2] bg-white px-4 py-2.5 text-sm font-semibold text-[#23364A] transition-colors hover:bg-[#F3F8F5] disabled:opacity-60 dark:border-[#1C4238] dark:bg-[#091E19] dark:text-[#D2E5DD]"
          >
            {resending && <Loader2 className="h-4 w-4 animate-spin text-[#00866A]" />}
            <span>{resending ? 'Sending...' : 'Resend Verification Email'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78]"
          >
            Back to Sign In
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking expenses, budgets, and insights in seconds."
    >
      <div className="space-y-4">
        {statusError && <AuthAlert type="error" message={statusError} />}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label
              htmlFor="signup-name"
              className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
            >
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                }
              }}
              placeholder="Your full name"
              autoComplete="name"
              disabled={submitting || googleLoading}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 disabled:opacity-60 dark:bg-[#091E19] dark:text-white ${
                fieldErrors.fullName
                  ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                  : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
              }`}
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs font-medium text-[#F04450]">
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
            >
              Email Address
            </label>
            <input
              id="signup-email"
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

          <PasswordInput
            id="signup-password"
            label="Password"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: '' }));
              }
            }}
            autoComplete="new-password"
            hint="Use at least 6 characters."
            error={fieldErrors.password}
            disabled={submitting || googleLoading}
          />

          <PasswordInput
            id="signup-confirm-password"
            label="Confirm Password"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
              }
            }}
            autoComplete="new-password"
            error={fieldErrors.confirmPassword}
            disabled={submitting || googleLoading}
          />

          <button
            type="submit"
            disabled={submitting || googleLoading || !isConfigured}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.24)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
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
          label="Sign up with Google"
          loading={googleLoading}
          disabled={submitting || !isConfigured}
          onClick={handleGoogleSignUp}
        />

        <p className="pt-1 text-center text-xs font-medium text-[#607080] dark:text-[#8EB0A3]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="font-bold text-[#00866A] hover:underline dark:text-[#66E3C2]"
          >
            Sign in
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
