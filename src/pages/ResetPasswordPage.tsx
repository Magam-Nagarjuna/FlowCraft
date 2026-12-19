import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/useAuthStore';
import { processAuthCallback } from '@/utils/authCallback';
import {
  hasErrors,
  validateResetPasswordForm,
  type FieldErrors,
} from '@/utils/authValidation';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const loading = useAuthStore((state) => state.loading);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const setSession = useAuthStore((state) => state.setSession);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Because detectSessionInUrl is disabled for single-owner PKCE handling,
  // exchange recovery ?code=... once when landing from a password reset email.
  const recoveryCode = searchParams.get('code');
  const recoveryError =
    searchParams.get('error_description') || searchParams.get('error');

  useEffect(() => {
    if (!recoveryCode && !recoveryError) return;

    let cancelled = false;
    void processAuthCallback({
      code: recoveryCode,
      urlError: recoveryError,
      isConfigured: authService.isConfigured(),
      getSession: () => authService.getSession(),
      exchangeCodeForSession: (authCode) =>
        authService.exchangeCodeForSession(authCode),
    }).then((outcome) => {
      if (cancelled) return;
      if (outcome.status === 'authenticated') {
        setSession(outcome.session);
        // Strip consumed single-use code so page refreshes preserve the session
        setSearchParams({}, { replace: true });
      } else {
        setSubmitError(outcome.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [recoveryCode, recoveryError, setSession, setSearchParams]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateResetPasswordForm(password, confirmPassword);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    const result = await resetPassword(password);
    if (!result.ok) {
      setSubmitError(
        result.error ??
          'Could not update your password. Request a new recovery link if this one expired.'
      );
      return;
    }

    setDone(true);
    window.setTimeout(() => navigate('/dashboard', { replace: true }), 1400);
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to protect your account."
      footer={
        <Link to="/login" className="font-semibold text-brand hover:underline">
          Back to Sign In
        </Link>
      }
    >
      {done ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Password updated</p>
              <p className="mt-1">Redirecting you to your dashboard...</p>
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
              htmlFor="reset-password"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              New password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                }}
                placeholder="At least 8 characters (letters & numbers)"
                className="fc-focus-ring h-10 w-full rounded-xl border border-line bg-surface pr-10 pl-3 text-sm text-ink placeholder:text-ink-subtle"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="fc-focus-ring absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-ink-subtle hover:text-ink cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-confirm"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    confirmPassword: undefined,
                  }));
                }
              }}
              placeholder="Repeat your new password"
              className="fc-focus-ring h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !isConfigured}
            className="fc-focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Update Password
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
