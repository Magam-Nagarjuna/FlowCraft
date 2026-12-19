import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { useAuthStore } from '@/store/useAuthStore';
import {
  hasErrors,
  sanitizeNextPath,
  validateLoginForm,
  type FieldErrors,
} from '@/utils/authValidation';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const loading = useAuthStore((state) => state.loading);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const loginWithEmail = useAuthStore((state) => state.loginWithEmail);
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (initialized && user) {
    return <Navigate to={nextPath} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateLoginForm(email, password);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    const result = await loginWithEmail(email, password);
    if (!result.ok) {
      setSubmitError(result.error ?? 'Could not sign in.');
      return;
    }
    navigate(nextPath, { replace: true });
  };

  const handleGoogle = async () => {
    setSubmitError(null);
    const result = await loginWithGoogle();
    if (!result.ok) {
      setSubmitError(result.error ?? 'Google sign-in failed.');
    }
  };

  return (
    <AuthLayout
      title="Sign in to FlowCraft"
      subtitle="Access your dashboard and saved workflows."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-brand hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <GoogleButton
        onClick={handleGoogle}
        disabled={!isConfigured}
        loading={loading}
      />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
          or
        </span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>

      {submitError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            placeholder="you@example.com"
            className="fc-focus-ring h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-ink"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-brand hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Enter your password"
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

        <button
          type="submit"
          disabled={loading || !isConfigured}
          className="fc-focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Sign In
        </button>
      </form>
    </AuthLayout>
  );
}
