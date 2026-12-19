import { useEffect } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { cn } from '@/utils/cn';

export function ToastBanner() {
  const toast = useFlowStore((state) => state.toast);
  const clearToast = useFlowStore((state) => state.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timeout = toast.type === 'error' ? 5000 : 3200;
    const timer = window.setTimeout(() => clearToast(), timeout);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 px-4"
      role="status"
      aria-live="polite"
    >
      <div
        className={cn(
          'pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl border bg-surface-elevated px-3.5 py-2.5 text-xs font-medium text-ink shadow-lg',
          toast.type === 'success' && 'border-emerald-500/35',
          toast.type === 'error' && 'border-rose-500/40',
          toast.type === 'warning' && 'border-amber-500/40'
        )}
      >
        {toast.type === 'success' && (
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-emerald-500"
            aria-hidden="true"
          />
        )}
        {toast.type === 'error' && (
          <AlertCircle
            className="h-4 w-4 shrink-0 text-rose-500"
            aria-hidden="true"
          />
        )}
        {toast.type === 'warning' && (
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-amber-500"
            aria-hidden="true"
          />
        )}
        <span>{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="ml-1 rounded p-0.5 text-ink-subtle hover:bg-surface-muted hover:text-ink cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
