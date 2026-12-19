import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { downloadTextFile } from '@/utils/download';
import { WORKFLOW_LIBRARY_KEY } from '@/utils/workflowStorage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Preserve saved workflows untouched; log diagnostic info to console
    console.error('FlowCraft runtime error:', error, info.componentStack);
  }

  private handleExportBackup = (): void => {
    try {
      const raw = window.localStorage.getItem(WORKFLOW_LIBRARY_KEY);
      if (!raw) return;
      downloadTextFile(
        raw,
        'flowcraft-saved-workflows-backup.json',
        'application/json;charset=utf-8'
      );
    } catch {
      // Ignore storage read errors during crash recovery
    }
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const hasSavedBackup = (() => {
      try {
        return Boolean(window.localStorage.getItem(WORKFLOW_LIBRARY_KEY));
      } catch {
        return false;
      }
    })();

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-canvas p-6 text-ink">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated p-6 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-semibold text-ink">
                Something went wrong
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                FlowCraft encountered an unexpected error. Your saved workflows
                in browser storage have <strong>not</strong> been deleted.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-line bg-surface-muted px-3 py-2 font-mono text-[11px] text-ink-muted break-words">
            {this.state.errorMessage}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {hasSavedBackup && (
              <button
                type="button"
                onClick={this.handleExportBackup}
                className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Backup JSON
              </button>
            )}
            <button
              type="button"
              onClick={this.handleRecover}
              className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="fc-focus-ring inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-medium text-white transition-colors hover:bg-brand-hover cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
