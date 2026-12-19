import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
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

export const DecisionNode = memo(function DecisionNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];
  const strokeColor = selected ? '#4f46e5' : STROKE_COLORS[data.color];

  return (
    <div
      className={cn(
        'relative flex h-[112px] w-[168px] items-center justify-center transition-transform duration-150',
        selected && 'drop-shadow-[0_0_10px_rgba(79,70,229,0.28)]'
      )}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="left" type="source" position={Position.Left} />

      <svg
        viewBox="0 0 168 112"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <polygon
          points="84,3 165,56 84,109 3,56"
          fill="var(--fc-node-bg)"
          stroke={strokeColor}
          strokeWidth={selected ? 2.2 : 1.6}
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 flex max-w-[104px] flex-col items-center px-2 text-center">
        <span
          className={cn(
            'mb-0.5 text-[9px] font-semibold uppercase tracking-wider',
            accent.text
          )}
        >
          Decision
        </span>
        <span className="line-clamp-2 text-[12px] font-semibold leading-tight text-ink">
          {data.label}
        </span>
      </div>

      <Handle id="right" type="source" position={Position.Right} />
      <Handle id="bottom" type="source" position={Position.Bottom} />
    </div>
  );
});
