import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/useAuthStore';
import { processAuthCallback } from '@/utils/authCallback';
import { sanitizeNextPath } from '@/utils/authValidation';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const [callbackError, setCallbackError] = useState<string | null>(null);

  const urlError =
    searchParams.get('error_description') || searchParams.get('error');
  const code = searchParams.get('code');
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const displayError = urlError || callbackError;

  useEffect(() => {
    if (urlError) return;

    let cancelled = false;

    void processAuthCallback({
      code,
      urlError,
      isConfigured: authService.isConfigured(),
      getSession: () => authService.getSession(),
      exchangeCodeForSession: (authCode) =>
        authService.exchangeCodeForSession(authCode),
    }).then((outcome) => {
      if (cancelled) return;
      if (outcome.status === 'authenticated') {
        setSession(outcome.session);
        navigate(nextPath, { replace: true });
      } else {
        setCallbackError(outcome.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [code, urlError, nextPath, navigate, setSession]);

  return (
    <AuthLayout
      title={displayError ? 'Authentication failed' : 'Completing sign-in'}
      subtitle={
        displayError
          ? 'We could not finish signing you in.'
          : 'Verifying your session securely...'
      }
    >
      {displayError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-700 dark:text-rose-300"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{displayError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="fc-focus-ring inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              Back to Sign In
            </Link>
            <Link
              to="/demo"
              className="fc-focus-ring inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              Try Demo
            </Link>
          </div>
        </div>
      ) : (
        <div
          className="flex items-center justify-center gap-2.5 py-6 text-sm text-ink-muted"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <span>Please wait a moment...</span>
        </div>
      )}
    </AuthLayout>
  );
}
