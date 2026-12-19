import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import type { WorkflowRecord } from '@/types/workflow';
import { cn } from '@/utils/cn';

interface GuestImportModalProps {
  open: boolean;
  guestWorkflows: WorkflowRecord[];
  onClose: () => void;
  onImport: (
    selected: WorkflowRecord[]
  ) => Promise<{
    importedCount: number;
    failedCount: number;
    firstError?: string;
  }>;
}

export function GuestImportModal({
  open,
  guestWorkflows,
  onClose,
  onImport,
}: GuestImportModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    guestWorkflows.map((wf) => wf.id)
  );
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !importing) {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, importing, onClose]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmImport = async () => {
    const chosen = guestWorkflows.filter((wf) => selectedSet.has(wf.id));
    if (chosen.length === 0) return;

    setImporting(true);
    setError(null);
    setDoneMessage(null);

    const outcome = await onImport(chosen);
    setImporting(false);

    if (outcome.failedCount > 0 && outcome.importedCount === 0) {
      setError(outcome.firstError ?? 'Could not import selected workflows.');
      return;
    }

    if (outcome.failedCount > 0) {
      setDoneMessage(
        `Imported ${outcome.importedCount} workflow${outcome.importedCount === 1 ? '' : 's'}. ${outcome.failedCount} failed (${outcome.firstError ?? 'unknown error'}).`
      );
      return;
    }

    setDoneMessage(
      `Imported ${outcome.importedCount} workflow${outcome.importedCount === 1 ? '' : 's'} into your account.`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-import-title"
    >
      <button
        type="button"
        aria-label="Close import modal"
        onClick={() => !importing && onClose()}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
      />
      <div
        ref={dialogRef}
        className="relative z-10 flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-surface-elevated shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/12 text-brand">
              <CloudUpload className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="guest-import-title"
                className="text-sm font-semibold text-ink"
              >
                Import Guest Workflows
              </h2>
              <p className="text-xs text-ink-subtle">
                Copies selected local workflows to your Supabase account. Guest
                data remains isolated in browser storage.
              </p>
            </div>
          </div>
          <Button
            ref={closeRef}
            variant="icon"
            size="icon"
            disabled={importing}
            onClick={onClose}
            aria-label="Close"
            title="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="fc-scroll flex-1 overflow-y-auto p-5">
          {doneMessage ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{doneMessage}</span>
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
                <span>
                  {selectedIds.length} of {guestWorkflows.length} selected
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.length === guestWorkflows.length
                        ? []
                        : guestWorkflows.map((wf) => wf.id)
                    )
                  }
                  className="font-medium text-brand hover:underline cursor-pointer"
                >
                  {selectedIds.length === guestWorkflows.length
                    ? 'Deselect all'
                    : 'Select all'}
                </button>
              </div>

              <ul className="space-y-2">
                {guestWorkflows.map((wf) => {
                  const checked = selectedSet.has(wf.id);
                  return (
                    <li key={wf.id}>
                      <label
                        className={cn(
                          'flex items-center gap-3 rounded-xl border p-3 transition-colors cursor-pointer',
                          checked
                            ? 'border-brand/50 bg-indigo-500/6'
                            : 'border-line bg-surface hover:border-line-strong'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(wf.id)}
                          className="h-4 w-4 rounded accent-brand"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-ink">
                            {wf.name}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                            {wf.nodes.length} nodes · {wf.edges.length} edges
                          </div>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
          {doneMessage ? (
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={importing}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={importing || selectedIds.length === 0}
                onClick={handleConfirmImport}
              >
                {importing && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Import {selectedIds.length} Selected
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
