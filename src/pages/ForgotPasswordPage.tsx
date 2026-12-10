import React, { useState } from 'react';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { AuthAlert } from '../components/AuthFormControls';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import type { AuthPageView } from './LoginPage';

interface ForgotPasswordPageProps {
  onNavigate: (view: AuthPageView) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onNavigate,
}) => {
  const { resetPasswordForEmail, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);

    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      setFieldError('Please enter a valid email address.');
      return;
    }

    setFieldError('');
    setSubmitting(true);
    const { error } = await resetPasswordForEmail(email);
    setSubmitting(false);

    if (error) {
      setStatusError(error);
    } else {
      setSentTo(email.trim());
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email and we'll send you a recovery link."
    >
      <div className="space-y-4">
        {statusError && <AuthAlert type="error" message={statusError} />}

        {sentTo ? (
          <div className="space-y-4">
            <AuthAlert
              type="success"
              message={`If an account exists for ${sentTo}, a password reset link has been sent. Open the link in your email to set a new password.`}
            />
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#079B78]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-semibold text-[#23364A] dark:text-[#D2E5DD]"
              >
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldError) setFieldError('');
                }}
                placeholder="name@example.com"
                autoComplete="email"
                disabled={submitting}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#101D35] outline-none transition-colors focus:ring-2 disabled:opacity-60 dark:bg-[#091E19] dark:text-white ${
                  fieldError
                    ? 'border-[#F04450] focus:border-[#F04450] focus:ring-[#FDECEF]'
                    : 'border-[#DCEAE2] focus:border-[#079B78] focus:ring-[#DDF5EB] dark:border-[#1C4238] dark:focus:ring-[#123B31]'
                }`}
              />
              {fieldError && (
                <p className="mt-1 text-xs font-medium text-[#F04450]">
                  {fieldError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00866A] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(0,134,106,0.24)] transition-colors hover:bg-[#079B78] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>{submitting ? 'Sending link...' : 'Send Recovery Link'}</span>
            </button>
          </form>
        )}

        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00866A] hover:underline dark:text-[#66E3C2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Sign In
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
