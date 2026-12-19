import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutTemplate, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TemplateMiniPreview } from '@/components/ui/TemplateMiniPreview';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import { WORKFLOW_TEMPLATES } from '@/data/templates';
import { useFlowStore } from '@/store/useFlowStore';
import type { WorkflowTemplate } from '@/types/workflow';
import { cn } from '@/utils/cn';

interface TemplatesModalProps {
  open: boolean;
  onClose: () => void;
  onApplied?: () => void;
  onSelectTemplate?: (template: WorkflowTemplate) => void | Promise<void>;
}

export function TemplatesModal({
  open,
  onClose,
  onApplied,
  onSelectTemplate,
}: TemplatesModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  useFocusTrap(dialogRef, open);
  const createWorkflowFromTemplate = useFlowStore(
    (state) => state.createWorkflowFromTemplate
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(WORKFLOW_TEMPLATES.map((item) => item.category))
    );
    return ['All', ...unique];
  }, []);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return WORKFLOW_TEMPLATES;
    return WORKFLOW_TEMPLATES.filter(
      (item) => item.category === selectedCategory
    );
  }, [selectedCategory]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const handleUseTemplate = async (template: WorkflowTemplate) => {
    if (onSelectTemplate) {
      await onSelectTemplate(template);
      onClose();
      onApplied?.();
      return;
    }
    createWorkflowFromTemplate(template);
    onClose();
    onApplied?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
    >
      <button
        type="button"
        aria-label="Close templates modal"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
      />
      <div
        ref={dialogRef}
        className="relative z-10 flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/12 text-brand">
              <LayoutTemplate className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="templates-modal-title"
                className="text-sm font-semibold text-ink"
              >
                Workflow Templates
              </h2>
              <p className="text-xs text-ink-subtle">
                Every template opens as a new workflow without overwriting your
                current work.
              </p>
            </div>
          </div>
          <Button
            ref={closeRef}
            variant="icon"
            size="icon"
            onClick={onClose}
            aria-label="Close templates"
            title="Close templates"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface-muted/50 px-5 py-2.5">
          {categories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  'fc-focus-ring rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-brand text-white'
                    : 'bg-surface text-ink-muted hover:bg-surface-elevated hover:text-ink border border-line'
                )}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="fc-scroll flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((template) => {
              const accent = ACCENT_TOKENS[template.accent];
              return (
                <article
                  key={template.id}
                  className="group flex flex-col rounded-2xl border border-line bg-surface-elevated p-3.5 transition-all hover:border-brand/50 hover:shadow-md"
                >
                  <TemplateMiniPreview nodes={template.nodes} edges={template.edges} />

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                        accent.badgeBg
                      )}
                    >
                      {template.category}
                    </span>
                    <span className="font-mono text-[10px] text-ink-subtle">
                      {template.nodes.length} nodes · {template.edges.length}{' '}
                      edges
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-semibold text-ink">
                    {template.name}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-ink-muted">
                    {template.description}
                  </p>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleUseTemplate(template)}
                    className="mt-3 w-full group-hover:border-brand group-hover:bg-brand group-hover:text-white"
                  >
                    Use Template
                  </Button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
