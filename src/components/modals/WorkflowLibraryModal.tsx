import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FolderOpen,
  LayoutTemplate,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useFlowStore } from '@/store/useFlowStore';
import { cn } from '@/utils/cn';
import { downloadTextFile } from '@/utils/download';
import { readCorruptedBackup } from '@/utils/workflowStorage';

interface WorkflowLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTemplates: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function WorkflowLibraryModal({
  open,
  onClose,
  onOpenTemplates,
}: WorkflowLibraryModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  useFocusTrap(dialogRef, open && !pendingDeleteId);

  const workflows = useFlowStore((state) => state.workflows);
  const activeWorkflowId = useFlowStore((state) => state.activeWorkflowId);
  const corruptedStorageWarning = useFlowStore(
    (state) => state.corruptedStorageWarning
  );
  const createNewWorkflow = useFlowStore((state) => state.createNewWorkflow);
  const switchWorkflow = useFlowStore((state) => state.switchWorkflow);
  const renameWorkflow = useFlowStore((state) => state.renameWorkflow);
  const duplicateWorkflow = useFlowStore((state) => state.duplicateWorkflow);
  const deleteWorkflow = useFlowStore((state) => state.deleteWorkflow);
  const dismissCorruptedStorageWarning = useFlowStore(
    (state) => state.dismissCorruptedStorageWarning
  );

  const sortedWorkflows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return [...workflows]
      .sort(
        (a, b) =>
          Date.parse(b.updatedAt || b.createdAt) -
          Date.parse(a.updatedAt || a.createdAt)
      )
      .filter((wf) =>
        normalized ? wf.name.toLowerCase().includes(normalized) : true
      );
  }, [workflows, query]);

  const pendingDelete = pendingDeleteId
    ? workflows.find((wf) => wf.id === pendingDeleteId) ?? null
    : null;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (pendingDeleteId) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onClose, pendingDeleteId]);

  if (!open) return null;

  const commitRename = (workflowId: string) => {
    renameWorkflow(workflowId, draftName);
    setRenamingId(null);
  };

  const handleDownloadCorruptedBackup = () => {
    const raw = readCorruptedBackup();
    if (!raw) return;
    downloadTextFile(raw, 'flowcraft-corrupted-backup.json', 'application/json');
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-modal-title"
      >
        <button
          type="button"
          aria-label="Close workflows library"
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
        />
        <div
          ref={dialogRef}
          className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/12 text-brand">
                <FolderOpen className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="library-modal-title"
                  className="text-sm font-semibold text-ink"
                >
                  Local Workflow Library
                </h2>
                <p className="text-xs text-ink-subtle">
                  {workflows.length} saved locally in this browser · No account
                  required
                </p>
              </div>
            </div>
            <Button
              ref={closeRef}
              variant="icon"
              size="icon"
              onClick={onClose}
              aria-label="Close workflow library"
              title="Close workflow library"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Corrupted storage recovery banner */}
          {corruptedStorageWarning && (
            <div className="border-b border-amber-500/30 bg-amber-500/10 px-5 py-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <p className="font-medium">{corruptedStorageWarning}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleDownloadCorruptedBackup}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download Backup
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => dismissCorruptedStorageWarning(false)}
                    >
                      Enable Auto-Save
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Actions & Search */}
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-muted/50 px-5 py-3">
            <div className="relative min-w-[180px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search recent workflows..."
                aria-label="Search workflows"
                className="fc-focus-ring h-8 w-full rounded-lg border border-line bg-surface-elevated pr-2.5 pl-8 text-xs text-ink placeholder:text-ink-subtle"
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onOpenTemplates();
              }}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
              Templates
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                createNewWorkflow('Untitled Workflow');
                onClose();
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Blank
            </Button>
          </div>

          {/* Workflow list */}
          <div className="fc-scroll flex-1 overflow-y-auto p-4">
            {sortedWorkflows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-xs text-ink-subtle">
                No workflows match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <ul className="space-y-2">
                {sortedWorkflows.map((wf) => {
                  const isActive = wf.id === activeWorkflowId;
                  const isRenaming = renamingId === wf.id;

                  return (
                    <li
                      key={wf.id}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition-colors',
                        isActive
                          ? 'border-brand/50 bg-indigo-500/6'
                          : 'border-line bg-surface-elevated hover:border-line-strong'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={draftName}
                              onChange={(event) =>
                                setDraftName(event.target.value)
                              }
                              onBlur={() => commitRename(wf.id)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') commitRename(wf.id);
                                if (event.key === 'Escape') {
                                  event.stopPropagation();
                                  setRenamingId(null);
                                }
                              }}
                              aria-label="Rename workflow"
                              className="fc-focus-ring h-7 w-full max-w-[260px] rounded-md border border-brand bg-surface px-2 text-xs font-medium text-ink"
                            />
                            <Button
                              variant="icon"
                              size="icon"
                              className="h-7 w-7"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => commitRename(wf.id)}
                              aria-label="Save name"
                              title="Save name"
                            >
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              switchWorkflow(wf.id);
                              onClose();
                            }}
                            className="fc-focus-ring flex max-w-full items-center gap-2 rounded text-left cursor-pointer"
                          >
                            <span className="truncate text-sm font-semibold text-ink hover:text-brand">
                              {wf.name}
                            </span>
                            {isActive && (
                              <span className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-brand">
                                Active
                              </span>
                            )}
                          </button>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-ink-subtle">
                          <span className="font-mono">
                            {wf.nodes.length} nodes · {wf.edges.length} edges
                          </span>
                          <span>Updated {formatDate(wf.updatedAt)}</span>
                          <span className="hidden sm:inline">
                            Created {formatDate(wf.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {!isActive && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              switchWorkflow(wf.id);
                              onClose();
                            }}
                          >
                            Open
                          </Button>
                        )}
                        <Button
                          variant="icon"
                          size="icon"
                          onClick={() => {
                            setDraftName(wf.name);
                            setRenamingId(wf.id);
                          }}
                          aria-label={`Rename ${wf.name}`}
                          title="Rename workflow"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="icon"
                          size="icon"
                          onClick={() => duplicateWorkflow(wf.id)}
                          aria-label={`Duplicate ${wf.name}`}
                          title="Duplicate workflow"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="icon"
                          size="icon"
                          onClick={() => setPendingDeleteId(wf.id)}
                          aria-label={`Delete ${wf.name}`}
                          title="Delete workflow"
                          className="hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete workflow?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.name}" from your local library? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Workflow"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDelete) deleteWorkflow(pendingDelete.id);
          setPendingDeleteId(null);
        }}
      />
    </>
  );
}
