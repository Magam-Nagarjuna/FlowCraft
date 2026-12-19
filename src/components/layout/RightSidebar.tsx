import {
  ArrowRight,
  Copy,
  GitBranch,
  Keyboard,
  Layers,
  MousePointerClick,
  Palette,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NodeIcon } from '@/components/ui/NodeIcon';
import { ACCENT_TOKENS, NODE_DEFINITION_MAP } from '@/constants/nodeRegistry';
import { useFlowStore } from '@/store/useFlowStore';
import type { AccentColor } from '@/types/flow';
import { cn } from '@/utils/cn';
import {
  DECISION_BRANCH_PRESETS,
  EDGE_STYLE_OPTIONS,
  type EdgeStyleType,
} from '@/utils/flowGraph';

const ACCENT_COLOR_LIST = Object.keys(ACCENT_TOKENS) as AccentColor[];

const SHORTCUT_ITEMS = [
  { keys: 'Ctrl/⌘ + S', action: 'Save workflow' },
  { keys: 'Ctrl/⌘ + Z', action: 'Undo' },
  { keys: 'Ctrl/⌘ + Shift + Z', action: 'Redo' },
  { keys: 'Ctrl/⌘ + D', action: 'Duplicate selected' },
  { keys: 'Del / Backspace', action: 'Delete selected' },
  { keys: 'Ctrl/⌘ + A', action: 'Select all' },
  { keys: 'Esc', action: 'Clear selection' },
];

export function RightSidebar() {
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const theme = useFlowStore((state) => state.theme);
  const selectedNodeIds = useFlowStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useFlowStore((state) => state.selectedEdgeIds);
  const setRightSidebarOpen = useFlowStore(
    (state) => state.setRightSidebarOpen
  );

  const updateNodeData = useFlowStore((state) => state.updateNodeData);
  const duplicateSelectedNodes = useFlowStore(
    (state) => state.duplicateSelectedNodes
  );
  const deleteNodeById = useFlowStore((state) => state.deleteNodeById);
  const updateEdge = useFlowStore((state) => state.updateEdge);
  const deleteEdgeById = useFlowStore((state) => state.deleteEdgeById);
  const deleteSelectedElements = useFlowStore(
    (state) => state.deleteSelectedElements
  );

  const isSingleNode =
    selectedNodeIds.length === 1 && selectedEdgeIds.length === 0;
  const isSingleEdge =
    selectedNodeIds.length === 0 && selectedEdgeIds.length === 1;
  const isMultiSelect =
    selectedNodeIds.length + selectedEdgeIds.length > 1;

  const selectedNode = isSingleNode
    ? nodes.find((node) => node.id === selectedNodeIds[0]) ?? null
    : null;
  const selectedEdge = isSingleEdge
    ? edges.find((edge) => edge.id === selectedEdgeIds[0]) ?? null
    : null;

  const sourceNode = selectedEdge
    ? nodes.find((node) => node.id === selectedEdge.source) ?? null
    : null;
  const targetNode = selectedEdge
    ? nodes.find((node) => node.id === selectedEdge.target) ?? null
    : null;

  const selectedNodeObjects = isMultiSelect
    ? nodes.filter((node) => selectedNodeIds.includes(node.id))
    : [];

  const connectedEdgesCount = isMultiSelect
    ? edges.filter(
        (edge) =>
          selectedNodeIds.includes(edge.source) ||
          selectedNodeIds.includes(edge.target)
      ).length
    : 0;

  return (
    <aside
      className="flex h-full w-72 shrink-0 flex-col border-l border-line bg-surface"
      aria-label="Properties inspector"
    >
      <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Properties
          </h2>
          <p className="mt-0.5 text-[11px] text-ink-subtle">
            {selectedNode
              ? `${NODE_DEFINITION_MAP[selectedNode.data.nodeType].label} node`
              : selectedEdge
                ? 'Selected connection'
                : isMultiSelect
                  ? `${selectedNodeIds.length} nodes, ${selectedEdgeIds.length} edges`
                  : 'Canvas overview'}
          </p>
        </div>
        <Button
          variant="icon"
          size="icon"
          className="h-7 w-7 lg:hidden"
          onClick={() => setRightSidebarOpen(false)}
          aria-label="Close properties inspector"
          title="Close properties inspector"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="fc-scroll flex-1 overflow-y-auto p-3.5">
        {selectedNode ? (
          <div className="space-y-4">
            {/* Header badge */}
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-muted/70 p-3">
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                  ACCENT_TOKENS[selectedNode.data.color].softBg,
                  ACCENT_TOKENS[selectedNode.data.color].text
                )}
              >
                <NodeIcon
                  nodeType={selectedNode.data.nodeType}
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-ink">
                  {selectedNode.data.label || 'Untitled node'}
                </div>
                <div className="text-[11px] text-ink-subtle">
                  {NODE_DEFINITION_MAP[selectedNode.data.nodeType].label}
                </div>
              </div>
            </div>

            {/* Label input */}
            <div>
              <label
                htmlFor="node-label-input"
                className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-subtle"
              >
                Label
              </label>
              <input
                id="node-label-input"
                type="text"
                value={selectedNode.data.label}
                onChange={(event) =>
                  updateNodeData(selectedNode.id, { label: event.target.value })
                }
                placeholder="Enter node label"
                className="fc-focus-ring h-9 w-full rounded-lg border border-line bg-surface-elevated px-2.5 text-xs font-medium text-ink placeholder:text-ink-subtle"
              />
            </div>

            {/* Description textarea */}
            <div>
              <label
                htmlFor="node-desc-input"
                className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-subtle"
              >
                Description
              </label>
              <textarea
                id="node-desc-input"
                rows={3}
                value={selectedNode.data.description ?? ''}
                onChange={(event) =>
                  updateNodeData(selectedNode.id, {
                    description: event.target.value,
                  })
                }
                placeholder="Add helpful context..."
                className="fc-focus-ring w-full resize-none rounded-lg border border-line bg-surface-elevated px-2.5 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-subtle"
              />
            </div>

            {/* Accent color picker */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                <Palette className="h-3 w-3" aria-hidden="true" />
                Accent Color
              </div>
              <div
                className="flex flex-wrap items-center gap-2"
                role="radiogroup"
                aria-label="Node accent color"
              >
                {ACCENT_COLOR_LIST.map((colorKey) => {
                  const token = ACCENT_TOKENS[colorKey];
                  const isActive = selectedNode.data.color === colorKey;
                  return (
                    <button
                      key={colorKey}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      aria-label={token.label}
                      title={token.label}
                      onClick={() =>
                        updateNodeData(selectedNode.id, { color: colorKey })
                      }
                      className={cn(
                        'fc-focus-ring flex h-7 w-7 items-center justify-center rounded-full border transition-transform cursor-pointer',
                        isActive
                          ? 'scale-110 border-ink ring-2 ring-brand/35'
                          : 'border-transparent hover:scale-105'
                      )}
                    >
                      <span
                        className={cn('h-5 w-5 rounded-full', token.swatch)}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coordinates */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line bg-surface-muted/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Position X
                </div>
                <div className="mt-1 font-mono text-xs text-ink">
                  {Math.round(selectedNode.position.x)}px
                </div>
              </div>
              <div className="rounded-lg border border-line bg-surface-muted/60 p-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Position Y
                </div>
                <div className="mt-1 font-mono text-xs text-ink">
                  {Math.round(selectedNode.position.y)}px
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-surface-muted/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                Node ID
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                {selectedNode.id}
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => duplicateSelectedNodes([selectedNode.id])}
                title="Duplicate node (Ctrl/Cmd + D)"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Duplicate
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => deleteNodeById(selectedNode.id)}
                title="Delete node and connected edges (Delete)"
                className="text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
            </div>
          </div>
        ) : selectedEdge ? (
          <div className="space-y-4">
            {/* Connection visual summary */}
            <div className="rounded-xl border border-line bg-surface-muted/70 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <GitBranch
                  className="h-4 w-4 text-brand"
                  aria-hidden="true"
                />
                <span>Connection</span>
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-xs text-ink-muted">
                <span className="max-w-[96px] truncate rounded-md border border-line bg-surface-elevated px-2 py-1 font-medium text-ink">
                  {sourceNode?.data.label ?? selectedEdge.source}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[96px] truncate rounded-md border border-line bg-surface-elevated px-2 py-1 font-medium text-ink">
                  {targetNode?.data.label ?? selectedEdge.target}
                </span>
              </div>
            </div>

            {/* Edge label input + quick decision branch chips */}
            <div>
              <label
                htmlFor="edge-label-input"
                className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-subtle"
              >
                Edge Label
              </label>
              <input
                id="edge-label-input"
                type="text"
                value={
                  typeof selectedEdge.label === 'string'
                    ? selectedEdge.label
                    : ''
                }
                onChange={(event) =>
                  updateEdge(selectedEdge.id, { label: event.target.value })
                }
                placeholder="e.g. Yes, No, Retry"
                className="fc-focus-ring h-9 w-full rounded-lg border border-line bg-surface-elevated px-2.5 text-xs font-medium text-ink placeholder:text-ink-subtle"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DECISION_BRANCH_PRESETS.map((preset) => {
                  const isActive = selectedEdge.label === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        updateEdge(selectedEdge.id, {
                          label: isActive ? '' : preset,
                        })
                      }
                      className={cn(
                        'fc-focus-ring rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                        isActive
                          ? 'border-brand bg-indigo-500/12 text-brand'
                          : 'border-line bg-surface-muted text-ink-muted hover:border-line-strong hover:text-ink'
                      )}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Edge routing style */}
            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                Edge Style
              </div>
              <div
                className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface-muted p-1"
                role="radiogroup"
                aria-label="Edge routing style"
              >
                {EDGE_STYLE_OPTIONS.map((option) => {
                  const currentType = (selectedEdge.type ??
                    'default') as EdgeStyleType;
                  const active = currentType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        updateEdge(selectedEdge.id, { type: option.value })
                      }
                      className={cn(
                        'fc-focus-ring rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                        active
                          ? 'bg-surface-elevated text-ink shadow-xs'
                          : 'text-ink-subtle hover:text-ink'
                      )}
                    >
                      {option.label.replace(' Step', '')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Animated toggle */}
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-elevated px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-3.5 w-3.5 text-brand"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-ink">
                  Animated Flow
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(selectedEdge.animated)}
                aria-label="Toggle animated edge"
                onClick={() =>
                  updateEdge(selectedEdge.id, {
                    animated: !selectedEdge.animated,
                  })
                }
                className={cn(
                  'fc-focus-ring relative h-5 w-9 rounded-full transition-colors cursor-pointer',
                  selectedEdge.animated ? 'bg-brand' : 'bg-line-strong'
                )}
              >
                <span
                  className={cn(
                    'absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform',
                    selectedEdge.animated && 'translate-x-4'
                  )}
                />
              </button>
            </div>

            <div className="rounded-lg border border-line bg-surface-muted/60 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                Edge ID
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                {selectedEdge.id}
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => deleteEdgeById(selectedEdge.id)}
                title="Delete connection (Delete)"
                className="w-full text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Connection
              </Button>
            </div>
          </div>
        ) : isMultiSelect ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-muted/70 p-3.5">
              <div className="text-xs font-semibold text-ink">
                Multiple items selected
              </div>
              <p className="mt-1 text-[11px] text-ink-muted">
                {selectedNodeIds.length} node
                {selectedNodeIds.length === 1 ? '' : 's'} and{' '}
                {selectedEdgeIds.length} edge
                {selectedEdgeIds.length === 1 ? '' : 's'} selected.
                {connectedEdgesCount > 0 &&
                  ` Deleting removes ${connectedEdgesCount} connected edge${connectedEdgesCount === 1 ? '' : 's'}.`}
              </p>
            </div>

            {selectedNodeObjects.length > 0 && (
              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Selected Nodes
                </div>
                <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
                  {selectedNodeObjects.slice(0, 12).map((node) => (
                    <li
                      key={node.id}
                      className="flex items-center gap-2 rounded-lg border border-line bg-surface-elevated px-2.5 py-1.5 text-xs text-ink"
                    >
                      <span
                        className={cn(
                          'h-2 w-2 shrink-0 rounded-full',
                          ACCENT_TOKENS[node.data.color].swatch
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{node.data.label}</span>
                    </li>
                  ))}
                  {selectedNodeObjects.length > 12 && (
                    <li className="px-2 py-1 text-[11px] text-ink-subtle">
                      +{selectedNodeObjects.length - 12} more
                    </li>
                  )}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 border-t border-line pt-3">
              {selectedNodeIds.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => duplicateSelectedNodes(selectedNodeIds)}
                  title="Duplicate selected nodes (Ctrl/Cmd + D)"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Duplicate {selectedNodeIds.length} Node
                  {selectedNodeIds.length === 1 ? '' : 's'}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={deleteSelectedElements}
                title="Delete selected elements (Delete)"
                className="text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Selected
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-dashed border-line bg-surface-muted/60 px-4 py-6 text-center">
              <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-ink-subtle shadow-xs">
                <MousePointerClick className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-xs font-semibold text-ink">
                No element selected
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                Click a node or connection to edit its label, style, color, or
                delete it.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                <Layers className="h-3 w-3" aria-hidden="true" />
                Diagram Summary
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-line bg-surface-elevated p-3">
                  <div className="text-[11px] text-ink-subtle">Nodes</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-ink">
                    {nodes.length}
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-surface-elevated p-3">
                  <div className="text-[11px] text-ink-subtle">Edges</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-ink">
                    {edges.length}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface-elevated px-3 py-2.5 text-xs">
                <span className="text-ink-subtle">Theme</span>
                <span className="font-medium capitalize text-ink">{theme}</span>
              </div>
            </div>

            <div className="space-y-2 border-t border-line pt-3">
              <div className="flex items-center gap-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                <Keyboard className="h-3 w-3" aria-hidden="true" />
                Shortcuts
              </div>
              <ul className="space-y-1.5 text-[11px]">
                {SHORTCUT_ITEMS.map((item) => (
                  <li
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-ink-muted"
                  >
                    <span>{item.action}</span>
                    <kbd className="shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-ink">
                      {item.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
