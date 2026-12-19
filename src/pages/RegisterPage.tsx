import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { useAuthStore } from '@/store/useAuthStore';
import {
  hasErrors,
  validateRegisterForm,
  type FieldErrors,
} from '@/utils/authValidation';

export function RegisterPage() {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const loading = useAuthStore((state) => state.loading);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const registerWithEmail = useAuthStore((state) => state.registerWithEmail);
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  if (initialized && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateRegisterForm(
      displayName,
      email,
      password,
      confirmPassword
    );
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    const result = await registerWithEmail(email, password, displayName);
    if (!result.ok) {
      setSubmitError(result.error ?? 'Could not create account.');
      return;
    }

    if (result.needsVerification) {
      setVerificationSent(true);
    }
  };

  const handleGoogle = async () => {
    setSubmitError(null);
    const result = await loginWithGoogle();
    if (!result.ok) {
      setSubmitError(result.error ?? 'Google sign-in failed.');
    }
  };

  if (verificationSent) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="We sent a confirmation link to activate your account."
        footer={
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Back to Sign In
          </Link>
        }
      >
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-1">
                We emailed a verification link to{' '}
                <strong className="font-semibold">{email}</strong>. Click it to
                finish setting up your FlowCraft account.
              </p>
            </div>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start saving and organizing your workflows with FlowCraft."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton
        onClick={handleGoogle}
        disabled={!isConfigured}
        loading={loading}
        label="Sign up with Google"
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
            htmlFor="register-name"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Display name <span className="text-ink-subtle">(optional)</span>
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Alex Rivera"
            className="fc-focus-ring h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle"
          />
          {fieldErrors.displayName && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.displayName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Email address
          </label>
          <input
            id="register-email"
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
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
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
            htmlFor="register-confirm"
            className="mb-1.5 block text-xs font-medium text-ink"
          >
            Confirm password
          </label>
          <input
            id="register-confirm"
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
            placeholder="Repeat your password"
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
          Create Account
        </button>
      </form>
    </AuthLayout>
  );
}
