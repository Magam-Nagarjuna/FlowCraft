import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Moon, Sun, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { useFlowStore } from '@/store/useFlowStore';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  const theme = useFlowStore((state) => state.theme);
  const toggleTheme = useFlowStore((state) => state.toggleTheme);
  const isConfigured = useAuthStore((state) => state.isConfigured);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Minimal top header */}
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface/80 px-4 backdrop-blur-sm sm:px-8">
        <Link
          to="/"
          className="fc-focus-ring inline-flex items-center gap-2.5 rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white shadow-xs">
            <Workflow className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-bold tracking-tight text-ink">
            FlowCraft
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/demo"
            className="fc-focus-ring inline-flex h-8 items-center rounded-lg border border-line bg-surface-elevated px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
          >
            Try Guest Demo
          </Link>
          <Button
            variant="icon"
            size="icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-line bg-surface-elevated p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-ink">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
            </div>

            {!isConfigured && (
              <div
                role="status"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Supabase not configured yet</p>
                  <p className="mt-0.5 opacity-90">
                    Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">
                      VITE_SUPABASE_PUBLISHABLE_KEY
                    </code>{' '}
                    to enable accounts. You can still explore every editor feature
                    in{' '}
                    <Link
                      to="/demo"
                      className="font-semibold underline underline-offset-2"
                    >
                      Guest Mode
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}

            {children}
          </div>

          {footer && (
            <div className="mt-5 text-center text-xs text-ink-muted">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
