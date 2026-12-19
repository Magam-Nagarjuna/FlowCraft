import { Plus } from 'lucide-react';
import { MINIMAP_NODE_COLORS } from '@/constants/nodeRegistry';
import type { FlowEdge, FlowNode } from '@/types/flow';
import { cn } from '@/utils/cn';

interface TemplateMiniPreviewProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  className?: string;
}

export function TemplateMiniPreview({
  nodes,
  edges,
  className,
}: TemplateMiniPreviewProps) {
  if (nodes.length === 0) {
    return (
      <div
        className={cn(
          'flex h-28 items-center justify-center rounded-xl border border-dashed border-line-strong bg-canvas',
          className
        )}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-subtle">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Empty Canvas
        </div>
      </div>
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + 180);
    maxY = Math.max(maxY, node.position.y + 72);
  }

  const pad = 28;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = Math.max(180, maxX - minX + pad * 2);
  const vbH = Math.max(120, maxY - minY + pad * 2);
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  return (
    <div
      className={cn(
        'flex h-28 items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas p-2',
        className
      )}
    >
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="h-full w-full"
        aria-hidden="true"
      >
        {edges.map((edge) => {
          const source = nodeMap.get(edge.source);
          const target = nodeMap.get(edge.target);
          if (!source || !target) return null;
          return (
            <line
              key={edge.id}
              x1={source.position.x + 90}
              y1={source.position.y + 36}
              x2={target.position.x + 90}
              y2={target.position.y + 36}
              stroke="var(--fc-edge)"
              strokeWidth={Math.max(4, vbW / 180)}
              strokeOpacity={0.55}
              strokeDasharray={edge.animated ? '14 10' : undefined}
            />
          );
        })}
        {nodes.map((node) => {
          const fill = MINIMAP_NODE_COLORS[node.data.nodeType] ?? '#6366f1';
          const isDiamond = node.data.nodeType === 'decision';
          const isPill =
            node.data.nodeType === 'start' || node.data.nodeType === 'end';
          if (isDiamond) {
            const cx = node.position.x + 90;
            const cy = node.position.y + 36;
            return (
              <polygon
                key={node.id}
                points={`${cx},${cy - 34} ${cx + 68},${cy} ${cx},${cy + 34} ${cx - 68},${cy}`}
                fill={fill}
                fillOpacity={0.88}
              />
            );
          }
          return (
            <rect
              key={node.id}
              x={node.position.x}
              y={node.position.y}
              width={180}
              height={72}
              rx={isPill ? 36 : 16}
              fill={fill}
              fillOpacity={0.88}
            />
          );
        })}
      </svg>
    </div>
  );
}
