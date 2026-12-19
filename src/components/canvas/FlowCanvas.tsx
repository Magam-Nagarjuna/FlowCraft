import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  useReactFlow,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { AlertCircle, X } from 'lucide-react';
import { CanvasControls } from '@/components/canvas/CanvasControls';
import { EmptyCanvasOverlay } from '@/components/canvas/EmptyCanvasOverlay';
import { FLOW_NODE_TYPES } from '@/components/canvas/nodeTypes';
import { MINIMAP_NODE_COLORS } from '@/constants/nodeRegistry';
import { useFlowStore } from '@/store/useFlowStore';
import type { FlowNodeType } from '@/types/flow';
import { DND_MIME_TYPE } from '@/utils/flowGraph';
import { cn } from '@/utils/cn';

const VALID_NODE_TYPES = new Set<string>([
  'start',
  'end',
  'process',
  'decision',
  'io',
  'database',
  'note',
]);

export function FlowCanvas() {
  const { screenToFlowPosition, setViewport, fitView } = useReactFlow();
  const [isDragOver, setIsDragOver] = useState(false);

  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const theme = useFlowStore((state) => state.theme);
  const showMiniMap = useFlowStore((state) => state.showMiniMap);
  const statusNotice = useFlowStore((state) => state.statusNotice);
  const setStatusNotice = useFlowStore((state) => state.setStatusNotice);
  const viewport = useFlowStore((state) => state.viewport);
  const viewportSyncVersion = useFlowStore(
    (state) => state.viewportSyncVersion
  );
  const updateViewport = useFlowStore((state) => state.updateViewport);

  const onNodesChange = useFlowStore((state) => state.onNodesChange);
  const onEdgesChange = useFlowStore((state) => state.onEdgesChange);
  const onNodeDragStart = useFlowStore((state) => state.onNodeDragStart);
  const onNodeDragStop = useFlowStore((state) => state.onNodeDragStop);
  const isValidConnection = useFlowStore((state) => state.isValidConnection);
  const onConnect = useFlowStore((state) => state.onConnect);
  const addNode = useFlowStore((state) => state.addNode);
  const setSelection = useFlowStore((state) => state.setSelection);

  // Ensure all edges display crisp closed arrowheads matching the active theme
  const displayEdges = useMemo(() => {
    const arrowColor = theme === 'dark' ? '#94a3b8' : '#475569';
    return edges.map((edge) => ({
      ...edge,
      markerEnd: edge.markerEnd ?? {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: edge.selected
          ? theme === 'dark'
            ? '#818cf8'
            : '#4f46e5'
          : arrowColor,
      },
    }));
  }, [edges, theme]);

  // Auto-dismiss transient status notices after 3.2s
  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [statusNotice, setStatusNotice]);

  // Restore saved viewport whenever the user switches/creates/imports a workflow
  useEffect(() => {
    if (viewportSyncVersion === 0) return;
    const isDefaultViewport =
      viewport.x === 0 && viewport.y === 0 && viewport.zoom === 1;
    if (isDefaultViewport && nodes.length > 0) {
      window.requestAnimationFrame(() => {
        fitView({ padding: 0.2, duration: 220 });
      });
    } else {
      setViewport(viewport, { duration: 0 });
    }
    // Intentionally triggered only on explicit workflow switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportSyncVersion]);

  const handleSelectionChange = useCallback(
    ({ nodes: selectedNodes, edges: selectedEdges }: OnSelectionChangeParams) => {
      setSelection(
        selectedNodes.map((node) => node.id),
        selectedEdges.map((edge) => edge.id)
      );
    },
    [setSelection]
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!isDragOver) setIsDragOver(true);
    },
    [isDragOver]
  );

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsDragOver(false);

      const rawType =
        event.dataTransfer.getData(DND_MIME_TYPE) ||
        event.dataTransfer.getData('text/plain');

      if (!rawType || !VALID_NODE_TYPES.has(rawType)) return;

      const nodeType = rawType as FlowNodeType;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      // Center newly dropped node slightly around the cursor
      addNode(nodeType, {
        x: position.x - 90,
        y: position.y - 32,
      });
    },
    [screenToFlowPosition, addNode]
  );

  return (
    <main
      className={cn(
        'relative h-full w-full flex-1 overflow-hidden bg-canvas transition-shadow duration-150',
        isDragOver && 'ring-2 ring-inset ring-brand/60'
      )}
      aria-label="Flowchart canvas workspace"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <ReactFlow
        nodes={nodes}
        edges={displayEdges}
        nodeTypes={FLOW_NODE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={onNodeDragStop}
        isValidConnection={isValidConnection}
        onConnect={onConnect}
        onSelectionChange={handleSelectionChange}
        onMoveEnd={(event, nextViewport) => {
          updateViewport(nextViewport, Boolean(event));
        }}
        defaultViewport={viewport}
        forceColorMode={theme}
        fitView={
          viewport.x === 0 && viewport.y === 0 && viewport.zoom === 1
        }
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={2}
        deleteKeyCode={null}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        defaultEdgeOptions={{
          type: 'smoothstep',
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: theme === 'dark' ? '#94a3b8' : '#475569',
          },
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.25}
          color={theme === 'dark' ? '#263042' : '#cbd5e1'}
        />

        {nodes.length === 0 && <EmptyCanvasOverlay />}

        {statusNotice && (
          <Panel position="top-center" className="!m-3">
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-surface-elevated px-3 py-2 text-xs font-medium text-ink shadow-md"
            >
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-rose-500"
                aria-hidden="true"
              />
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                aria-label="Dismiss notification"
                className="ml-1 rounded p-0.5 text-ink-subtle hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </Panel>
        )}

        <Panel position="bottom-left" className="!m-3">
          <CanvasControls />
        </Panel>

        {showMiniMap && (
          <MiniMap
            position="bottom-right"
            className="!m-3 hidden sm:block"
            pannable
            zoomable
            nodeStrokeWidth={2}
            maskColor={
              theme === 'dark'
                ? 'rgba(11, 14, 20, 0.74)'
                : 'rgba(244, 246, 250, 0.72)'
            }
            nodeColor={(node) => {
              const type = (node.type ?? 'process') as FlowNodeType;
              return MINIMAP_NODE_COLORS[type] ?? '#6366f1';
            }}
          />
        )}
      </ReactFlow>
    </main>
  );
}
