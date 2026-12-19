import { memo } from 'react';
import { type NodeProps } from '@xyflow/react';
import { StickyNote } from 'lucide-react';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import type { FlowNode } from '@/types/flow';
import { cn } from '@/utils/cn';

const NOTE_SURFACE_STYLES: Record<string, string> = {
  emerald:
    'bg-emerald-50/75 border-emerald-400/70 dark:bg-emerald-950/35 dark:border-emerald-600/60',
  rose: 'bg-rose-50/75 border-rose-400/70 dark:bg-rose-950/35 dark:border-rose-600/60',
  indigo:
    'bg-indigo-50/75 border-indigo-400/70 dark:bg-indigo-950/35 dark:border-indigo-600/60',
  amber:
    'bg-amber-50/80 border-amber-400/75 dark:bg-amber-950/35 dark:border-amber-600/60',
  sky: 'bg-sky-50/75 border-sky-400/70 dark:bg-sky-950/35 dark:border-sky-600/60',
  violet:
    'bg-violet-50/75 border-violet-400/70 dark:bg-violet-950/35 dark:border-violet-600/60',
  slate:
    'bg-amber-50/70 border-slate-400/70 dark:bg-slate-800/75 dark:border-slate-600/80',
};

export const TextNoteNode = memo(function TextNoteNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];

  return (
    <div
      className={cn(
        'relative w-[220px] rounded-xl border border-dashed px-3.5 py-3 shadow-xs transition-shadow duration-150',
        NOTE_SURFACE_STYLES[data.color] ?? NOTE_SURFACE_STYLES.slate,
        selected && 'fc-node-card-selected border-solid border-brand'
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5">
        <StickyNote
          className={cn('h-3.5 w-3.5 shrink-0', accent.text)}
          aria-hidden="true"
        />
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          {data.label}
        </span>
      </div>
      <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-ink-muted">
        {data.description || 'Add contextual notes for your team.'}
      </p>
    </div>
  );
});
