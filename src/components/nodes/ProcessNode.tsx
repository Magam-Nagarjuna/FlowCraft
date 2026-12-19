import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Square } from 'lucide-react';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import type { FlowNode } from '@/types/flow';
import { cn } from '@/utils/cn';

export const ProcessNode = memo(function ProcessNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];

  return (
    <div
      className={cn(
        'fc-node-card relative min-w-[208px] max-w-[260px] overflow-hidden rounded-xl border transition-shadow duration-150',
        selected
          ? 'fc-node-card-selected border-brand'
          : 'border-line hover:border-line-strong'
      )}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="left" type="target" position={Position.Left} />

      <div className={cn('h-1 w-full', accent.swatch)} />

      <div className="px-3.5 py-3">
        <div className="mb-1.5 flex items-center gap-2">
          <span
            className={cn(
              'inline-flex h-5 w-5 items-center justify-center rounded-md',
              accent.softBg,
              accent.text
            )}
          >
            <Square className="h-3 w-3" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
            Process
          </span>
        </div>

        <div className="text-[13px] font-semibold leading-snug text-ink">
          {data.label}
        </div>
        {data.description && (
          <div className="mt-1 text-[11px] leading-relaxed text-ink-muted">
            {data.description}
          </div>
        )}
      </div>

      <Handle id="right" type="source" position={Position.Right} />
      <Handle id="bottom" type="source" position={Position.Bottom} />
    </div>
  );
});
