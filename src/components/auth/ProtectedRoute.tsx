import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, Workflow } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { evaluateProtectedRouteAccess } from '@/utils/authValidation';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation();
  const initialized = useAuthStore((state) => state.initialized);
  const user = useAuthStore((state) => state.user);

  const decision = evaluateProtectedRouteAccess({
    initialized,
    isAuthenticated: Boolean(user),
    currentPath: `${location.pathname}${location.search}`,
  });

  if (decision.status === 'loading') {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center bg-canvas text-ink"
        role="status"
        aria-live="polite"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
          <Workflow className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <span>Checking your session...</span>
        </div>
      </div>
    );
  }

  if (decision.status === 'redirect') {
    return <Navigate to={decision.to} replace />;
  }

  return <>{children}</>;
}
