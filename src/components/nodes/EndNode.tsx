import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Flag } from 'lucide-react';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import type { FlowNode } from '@/types/flow';
import { cn } from '@/utils/cn';

export const EndNode = memo(function EndNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];

  return (
    <div
      className={cn(
        'fc-node-card relative flex min-w-[180px] max-w-[230px] items-center gap-3 rounded-full border-2 px-4 py-2.5 transition-shadow duration-150',
        selected ? 'fc-node-card-selected border-brand' : accent.border
      )}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="left" type="target" position={Position.Left} />

      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
          accent.softBg,
          accent.text
        )}
      >
        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 pr-1">
        <div className="truncate text-[13px] font-semibold leading-tight text-ink">
          {data.label}
        </div>
        {data.description && (
          <div className="mt-0.5 truncate text-[11px] leading-tight text-ink-subtle">
            {data.description}
          </div>
        )}
      </div>
    </div>
  );
});
