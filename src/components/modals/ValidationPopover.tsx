import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { cn } from '@/utils/cn';
import { validateWorkflowGraph } from '@/utils/workflowValidation';

export function ValidationPopover() {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const focusElements = useFlowStore((state) => state.focusElements);

  const issues = useMemo(
    () => validateWorkflowGraph(nodes, edges),
    [nodes, edges]
  );

  const errorCount = issues.filter((item) => item.severity === 'error').length;
  const warningCount = issues.length - errorCount;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={popoverRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={
          issues.length === 0
            ? 'Workflow validation: no issues'
            : `Workflow validation: ${issues.length} issue${issues.length === 1 ? '' : 's'}`
        }
        title={
          issues.length === 0
            ? 'Workflow looks valid'
            : `${issues.length} validation issue${issues.length === 1 ? '' : 's'} — click to review`
        }
        className={cn(
          'fc-focus-ring inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer',
          errorCount > 0
            ? 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400'
            : warningCount > 0
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              : 'border-line bg-surface-muted text-emerald-700 dark:text-emerald-400 hover:border-line-strong'
        )}
      >
        {errorCount > 0 ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : warningCount > 0 ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="font-mono text-[11px]">{issues.length}</span>
      </button>

      {open && (
        <div
          role="region"
          aria-label="Workflow validation issues"
          className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-surface-elevated p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">
              Workflow Validation
            </h3>
            <span className="text-[10px] font-medium text-ink-subtle">
              Non-blocking
            </span>
          </div>

          {issues.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {nodes.length === 0
                  ? 'Add nodes to start validating your workflow.'
                  : 'All checks passed. Start, End, and branch connections look healthy.'}
              </span>
            </div>
          ) : (
            <ul className="fc-scroll max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
              {issues.map((issue) => {
                const isClickable = Boolean(
                  issue.nodeIds?.length || issue.edgeIds?.length
                );
                return (
                  <li key={issue.id}>
                    <button
                      type="button"
                      disabled={!isClickable}
                      onClick={() => {
                        if (!isClickable) return;
                        focusElements(issue.nodeIds ?? [], issue.edgeIds ?? []);
                        setOpen(false);
                      }}
                      className={cn(
                        'fc-focus-ring flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] leading-snug transition-colors',
                        issue.severity === 'error'
                          ? 'border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300'
                          : 'border-amber-500/25 bg-amber-500/8 text-amber-800 dark:text-amber-300',
                        isClickable && 'hover:brightness-95 cursor-pointer'
                      )}
                    >
                      {issue.severity === 'error' ? (
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{issue.message}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
