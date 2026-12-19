import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Database } from 'lucide-react';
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

export const DatabaseNode = memo(function DatabaseNode({
  data,
  selected,
}: NodeProps<FlowNode>) {
  const accent = ACCENT_TOKENS[data.color];
  const strokeColor = selected ? '#4f46e5' : STROKE_COLORS[data.color];

  return (
    <div
      className={cn(
        'relative flex h-[78px] w-[196px] flex-col justify-center px-4 pt-4 pb-2',
        selected && 'drop-shadow-[0_0_10px_rgba(79,70,229,0.28)]'
      )}
    >
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="left" type="target" position={Position.Left} />

      <svg
        viewBox="0 0 196 78"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {/* Cylinder body */}
        <path
          d="M2,13 L2,64 C2,71 44,76 98,76 C152,76 194,71 194,64 L194,13"
          fill="var(--fc-node-bg)"
          stroke={strokeColor}
          strokeWidth={selected ? 2.2 : 1.5}
        />
        {/* Cylinder top cap */}
        <ellipse
          cx="98"
          cy="13"
          rx="96"
          ry="11"
          fill="var(--fc-surface-muted)"
          stroke={strokeColor}
          strokeWidth={selected ? 2.2 : 1.5}
        />
      </svg>

      <div className="relative z-10 flex items-center gap-2.5">
        <div
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
            accent.softBg,
            accent.text
          )}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold leading-tight text-ink">
            {data.label}
          </div>
          {data.description && (
            <div className="mt-0.5 truncate text-[11px] text-ink-muted">
              {data.description}
            </div>
          )}
        </div>
      </div>

      <Handle id="right" type="source" position={Position.Right} />
      <Handle id="bottom" type="source" position={Position.Bottom} />
    </div>
  );
});
