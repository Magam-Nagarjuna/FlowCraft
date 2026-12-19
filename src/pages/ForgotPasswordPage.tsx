import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { useAuthStore } from '@/store/useAuthStore';
import { validateEmail } from '@/utils/authValidation';

export function ForgotPasswordPage() {
  const loading = useAuthStore((state) => state.loading);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const sendPasswordReset = useAuthStore((state) => state.sendPasswordReset);

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    const err = validateEmail(email);
    setEmailError(err);
    if (err) return;

    const result = await sendPasswordReset(email);
    if (!result.ok) {
      setSubmitError(result.error ?? 'Could not send password reset email.');
      return;
    }
    setSent(true);
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email address and we'll send you a recovery link."
      footer={
        <Link to="/login" className="font-semibold text-brand hover:underline">
          Back to Sign In
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Recovery email sent</p>
              <p className="mt-1">
                If an account exists for <strong>{email}</strong>, a password
                reset link is on its way.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="you@example.com"
              className="fc-focus-ring h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
            />
            {emailError && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {emailError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !isConfigured}
            className="fc-focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Send Reset Link
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
