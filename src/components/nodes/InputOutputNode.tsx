import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ArrowLeftRight } from 'lucide-react';
import { ACCENT_TOKENS } from '@/constants/nodeRegistry';
import type { FlowNode } from '@/types/flow';
import { cn } from '@/utils/cn';

const STROKE_COLORS: Record<string, string> = {
  emerald: '#10b981',
  rose: '#f43f5e',
  indigo: '#6366f1',
  amber: '#f59e0b',
  sky: '#0ea5e9',
  violet: '#8b5cf6',
  slate: '#64748b',
};

export const InputOutputNode = memo(function InputOutputNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];
  const strokeColor = selected ? '#4f46e5' : STROKE_COLORS[data.color];

  return (
    <div
      className={cn(
        'relative flex min-h-[68px] w-[208px] items-center justify-center px-6 py-2.5',
        selected && 'drop-shadow-[0_0_10px_rgba(79,70,229,0.28)]'
      )}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="left" type="target" position={Position.Left} />

      <svg
        viewBox="0 0 208 68"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <polygon
          points="18,2 206,2 190,66 2,66"
          fill="var(--fc-node-bg)"
          stroke={strokeColor}
          strokeWidth={selected ? 2.2 : 1.5}
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 w-full min-w-0">
        <div className="mb-0.5 flex items-center gap-1.5">
          <ArrowLeftRight
            className={cn('h-3 w-3 shrink-0', accent.text)}
            aria-hidden="true"
          />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
            I/O
          </span>
        </div>
        <div className="truncate text-[13px] font-semibold leading-tight text-ink">
          {data.label}
        </div>
        {data.description && (
          <div className="mt-0.5 truncate font-mono text-[10px] text-ink-muted">
            {data.description}
          </div>
        )}
      </div>

      <Handle id="right" type="source" position={Position.Right} />
      <Handle id="bottom" type="source" position={Position.Bottom} />
    </div>
  );
});
