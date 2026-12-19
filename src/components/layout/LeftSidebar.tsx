import { useMemo, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { GripVertical, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NodeIcon } from '@/components/ui/NodeIcon';
import {
  ACCENT_TOKENS,
  NODE_CATEGORIES,
  NODE_DEFINITIONS,
} from '@/constants/nodeRegistry';
import { useFlowStore } from '@/store/useFlowStore';
import type { FlowNodeType } from '@/types/flow';
import { cn } from '@/utils/cn';
import { DND_MIME_TYPE } from '@/utils/flowGraph';

export function LeftSidebar() {
  const [query, setQuery] = useState('');
  const addCounterRef = useRef(0);
  const { screenToFlowPosition } = useReactFlow();

  const addNode = useFlowStore((state) => state.addNode);
  const setLeftSidebarOpen = useFlowStore((state) => state.setLeftSidebarOpen);

  const groupedNodes = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return NODE_CATEGORIES.map((category) => ({
      ...category,
      items: NODE_DEFINITIONS.filter((item) => {
        if (item.category !== category.id) return false;
        if (!normalized) return true;
        return (
          item.label.toLowerCase().includes(normalized) ||
          item.description.toLowerCase().includes(normalized)
        );
      }),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  const handleDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    nodeType: FlowNodeType
  ) => {
    event.dataTransfer.setData(DND_MIME_TYPE, nodeType);
    event.dataTransfer.setData('text/plain', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleQuickAdd = (nodeType: FlowNodeType) => {
    const canvasEl = document.querySelector('.react-flow');
    const rect = canvasEl?.getBoundingClientRect();

    const offsetStep = (addCounterRef.current % 5) * 28;
    addCounterRef.current += 1;

    const screenPoint = rect
      ? {
          x: rect.left + rect.width / 2 - 40 + offsetStep,
          y: rect.top + rect.height / 2 - 40 + offsetStep,
        }
      : {
          x: window.innerWidth / 2 - 40 + offsetStep,
          y: window.innerHeight / 2 - 40 + offsetStep,
        };

    const flowPos = screenToFlowPosition(screenPoint);
    addNode(nodeType, {
      x: flowPos.x - 90,
      y: flowPos.y - 32,
    });

    // Close drawer automatically on narrow viewports so user sees the added node
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setLeftSidebarOpen(false);
    }
  };

  return (
    <aside
      className="flex h-full w-64 shrink-0 flex-col border-r border-line bg-surface"
      aria-label="Node palette"
    >
      <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Node Library
          </h2>
          <p className="mt-0.5 text-[11px] text-ink-subtle">
            Drag to canvas or click +
          </p>
        </div>
        <Button
          variant="icon"
          size="icon"
          className="h-7 w-7 lg:hidden"
          onClick={() => setLeftSidebarOpen(false)}
          aria-label="Close node library"
          title="Close node library"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Search */}
      <div className="border-b border-line px-3 py-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter nodes..."
            aria-label="Filter node types"
            className="fc-focus-ring h-8 w-full rounded-lg border border-line bg-surface-muted pr-2.5 pl-8 text-xs text-ink placeholder:text-ink-subtle"
          />
        </div>
      </div>

      {/* Node Groups */}
      <div className="fc-scroll flex-1 overflow-y-auto px-3 py-3">
        {groupedNodes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-xs text-ink-subtle">
            No nodes match &ldquo;{query}&rdquo;
          </div>
        ) : (
          <div className="space-y-4">
            {groupedNodes.map((group) => (
              <section key={group.id} aria-labelledby={`cat-${group.id}`}>
                <h3
                  id={`cat-${group.id}`}
                  className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle"
                >
                  {group.label}
                </h3>
                <ul className="space-y-1.5">
                  {group.items.map((node) => {
                    const accent = ACCENT_TOKENS[node.defaultColor];
                    return (
                      <li key={node.type}>
                        <div
                          draggable
                          onDragStart={(event) =>
                            handleDragStart(event, node.type)
                          }
                          title={`Drag ${node.label} onto the canvas`}
                          className="group flex cursor-grab items-start gap-2.5 rounded-xl border border-line bg-surface-elevated p-2.5 transition-colors hover:border-line-strong hover:bg-surface-muted active:cursor-grabbing"
                        >
                          <div
                            className={cn(
                              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                              accent.softBg,
                              accent.text
                            )}
                          >
                            <NodeIcon
                              nodeType={node.type}
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-semibold text-ink">
                                {node.label}
                              </span>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleQuickAdd(node.type);
                                  }}
                                  aria-label={`Add ${node.label} node to canvas`}
                                  title={`Add ${node.label} to canvas`}
                                  className="fc-focus-ring flex h-6 w-6 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-indigo-500/12 hover:text-brand cursor-pointer"
                                >
                                  <Plus
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                                <GripVertical
                                  className="h-3.5 w-3.5 shrink-0 text-ink-subtle/50 group-hover:text-ink-subtle"
                                  aria-hidden="true"
                                />
                              </div>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-muted">
                              {node.description}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Footer tip */}
      <div className="border-t border-line bg-surface-muted/60 px-3.5 py-2.5">
        <p className="text-[11px] leading-snug text-ink-subtle">
          Hold <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px] text-ink-muted">Shift</kbd> to box-select or multi-select multiple nodes.
        </p>
      </div>
    </aside>
  );
}
