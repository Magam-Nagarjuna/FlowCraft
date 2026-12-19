import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2, Workflow } from 'lucide-react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { useAuthStore } from '@/store/useAuthStore';
import { useFlowStore } from '@/store/useFlowStore';

// Lazy-load heavier authenticated / editor routes so Landing Page loads fast
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const EditorPage = lazy(() =>
  import('@/pages/EditorPage').then((m) => ({ default: m.EditorPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-canvas text-ink"
      role="status"
      aria-live="polite"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm">
        <Workflow className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" aria-hidden="true" />
        <span>Loading FlowCraft...</span>
      </div>
    </div>
  );
}

export default function App() {
  const theme = useFlowStore((state) => state.theme);
  const initializeAuth = useAuthStore((state) => state.initialize);

  // Sync global light/dark theme across all routes (Landing, Auth, Dashboard, Editor)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Initialize Supabase session listener once on app startup
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initializeAuth().then((unsubscribe) => {
      cleanup = unsubscribe;
    });
    return () => {
      cleanup?.();
    };
  }, [initializeAuth]);

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/editor/:workflowId"
            element={
              <ProtectedRoute>
                <EditorPage mode="workflow" />
              </ProtectedRoute>
            }
          />

          <Route path="/demo" element={<EditorPage mode="demo" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
