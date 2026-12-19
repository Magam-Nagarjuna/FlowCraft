import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { workflowService } from '@/services/workflowService';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';

interface EditorPageProps {
  mode: 'demo' | 'workflow';
}

export function EditorPage({ mode }: EditorPageProps) {
  const { workflowId } = useParams<{ workflowId: string }>();
  const user = useAuthStore((state) => state.user);
  const enterGuestMode = useFlowStore((state) => state.enterGuestMode);
  const loadCloudWorkflowIntoCanvas = useFlowStore(
    (state) => state.loadCloudWorkflowIntoCanvas
  );
  const setActiveWorkflowMeta = useCloudWorkflowStore(
    (state) => state.setActiveWorkflowMeta
  );

  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(
    mode === 'demo' ? 'ready' : 'loading'
  );
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  // Guest Mode (/demo): isolate completely from cloud workflows and use localStorage
  useEffect(() => {
    if (mode !== 'demo') return;
    setActiveWorkflowMeta(null);
    enterGuestMode();
    return () => {
      // Nothing to clear; guest localStorage stays isolated
    };
  }, [mode, enterGuestMode, setActiveWorkflowMeta]);

  // Cloud Workflow Mode (/editor/:workflowId): fetch real row from Supabase with ownership check
  useEffect(() => {
    if (mode !== 'workflow' || !workflowId || !user?.id) return;

    let cancelled = false;

    const load = async () => {
      setLoadState('loading');
      setErrorCode(null);
      setErrorMessage(null);

      const result = await workflowService.getWorkflowById(workflowId, user.id);
      if (cancelled) return;

      if (!result.ok) {
        setLoadState('error');
        setErrorCode(result.code);
        setErrorMessage(result.error);
        return;
      }

      loadCloudWorkflowIntoCanvas(result.data);
      setActiveWorkflowMeta(result.data);
      setLoadState('ready');
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    workflowId,
    user?.id,
    retryTick,
    loadCloudWorkflowIntoCanvas,
    setActiveWorkflowMeta,
  ]);

  if (mode === 'workflow' && loadState === 'loading') {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center bg-canvas text-ink"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2.5 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          <span>Loading workflow from cloud...</span>
        </div>
      </div>
    );
  }

  if (mode === 'workflow' && loadState === 'error') {
    const canRetry = errorCode === 'network' || errorCode === 'error';
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated p-6 text-center shadow-lg">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-base font-semibold text-ink">
            {errorCode === 'forbidden'
              ? 'Access denied'
              : errorCode === 'network'
                ? 'Connection error'
                : 'Workflow not found'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            {errorMessage ??
              'This workflow could not be loaded or you do not have permission to open it.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {canRetry && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRetryTick((prev) => prev + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            )}
            <Link
              to="/dashboard"
              className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Dashboard
            </Link>
            <Link
              to="/demo"
              className="fc-focus-ring inline-flex h-8 items-center rounded-lg border border-line bg-surface px-4 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              Guest Editor
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AppShell isGuestMode={mode === 'demo'} />;
}
