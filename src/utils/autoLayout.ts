import { graphlib, layout } from '@dagrejs/dagre';
import type { FlowEdge, FlowNode, FlowNodeType } from '../types/flow.ts';
import type { LayoutDirection, LayoutOptions } from '../types/workflow.ts';

const NODE_LAYOUT_SIZE: Record<
  FlowNodeType,
  { width: number; height: number }
> = {
  start: { width: 204, height: 60 },
  end: { width: 204, height: 60 },
  process: { width: 224, height: 84 },
  decision: { width: 168, height: 112 },
  io: { width: 212, height: 72 },
  database: { width: 200, height: 80 },
  note: { width: 220, height: 96 },
};

export interface AutoLayoutResult {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

function getEdgeHandlesForDirection(
  sourceNode: FlowNode | undefined,
  targetNode: FlowNode | undefined,
  direction: LayoutDirection,
  sourceBranchIndex: number,
  sourceBranchCount: number
): { sourceHandle?: string; targetHandle?: string } {
  if (!sourceNode || !targetNode) return {};

  const targetHandle = direction === 'LR' ? 'left' : 'top';

  if (sourceNode.data.nodeType === 'decision' && sourceBranchCount > 1) {
    if (direction === 'TB') {
      const order = ['bottom', 'right', 'left'];
      return {
        sourceHandle: order[sourceBranchIndex % order.length],
        targetHandle,
      };
    }
    const order = ['right', 'bottom', 'left'];
    return {
      sourceHandle: order[sourceBranchIndex % order.length],
      targetHandle,
    };
  }

  return {
    sourceHandle: direction === 'LR' ? 'right' : 'bottom',
    targetHandle,
  };
}

/**
 * Computes a deterministic directional layout using Dagre.
 * Handles disconnected components and graphs containing cycles cleanly.
 * Text notes are arranged alongside the graph without distorting flow ranks.
 */
export function computeAutoLayout(
  nodes: FlowNode[],
  edges: FlowEdge[],
  options: LayoutOptions
): AutoLayoutResult {
  if (nodes.length === 0) {
    return { nodes, edges };
  }

  const direction: LayoutDirection = options.direction;
  const nodeSpacing = options.nodeSpacing ?? 56;
  const rankSpacing = options.rankSpacing ?? 84;

  const graphNodes = nodes.filter((node) => node.data.nodeType !== 'note');
  const noteNodes = nodes.filter((node) => node.data.nodeType === 'note');
  const graphNodeIds = new Set(graphNodes.map((node) => node.id));
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  const g = new graphlib.Graph({ multigraph: true });
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: nodeSpacing,
    ranksep: rankSpacing,
    marginx: 24,
    marginy: 24,
  });

  for (const node of graphNodes) {
    const size = NODE_LAYOUT_SIZE[node.data.nodeType];
    g.setNode(node.id, { width: size.width, height: size.height });
  }

  const validGraphEdges = edges.filter(
    (edge) => graphNodeIds.has(edge.source) && graphNodeIds.has(edge.target)
  );

  for (const edge of validGraphEdges) {
    g.setEdge(edge.source, edge.target, {}, edge.id);
  }

  if (graphNodes.length > 0) {
    layout(g);
  }

  let maxRight = 0;
  let minTop = Infinity;

  const positionedGraphNodes = graphNodes.map((node) => {
    const laidOut = g.node(node.id) as { x: number; y: number } | undefined;
    const size = NODE_LAYOUT_SIZE[node.data.nodeType];
    if (!laidOut) return node;

    const x = Math.round(laidOut.x - size.width / 2);
    const y = Math.round(laidOut.y - size.height / 2);
    maxRight = Math.max(maxRight, x + size.width);
    minTop = Math.min(minTop, y);

    return {
      ...node,
      position: { x, y },
    };
  });

  // Stack any annotation notes cleanly along the right margin of the diagram
  const noteStartX = graphNodes.length > 0 ? maxRight + 64 : 24;
  const noteStartY = Number.isFinite(minTop) ? minTop : 24;

  const positionedNoteNodes = noteNodes.map((node, index) => ({
    ...node,
    position: {
      x: Math.round(noteStartX),
      y: Math.round(noteStartY + index * (NODE_LAYOUT_SIZE.note.height + 24)),
    },
  }));

  const positionedById = new Map(
    [...positionedGraphNodes, ...positionedNoteNodes].map((node) => [
      node.id,
      node,
    ])
  );

  // Count outgoing edges per source to assign tidy branch handles on Decision nodes
  const outgoingBySource = new Map<string, FlowEdge[]>();
  for (const edge of edges) {
    const list = outgoingBySource.get(edge.source) ?? [];
    list.push(edge);
    outgoingBySource.set(edge.source, list);
  }

  const nextEdges = edges.map((edge) => {
    const siblings = outgoingBySource.get(edge.source) ?? [];
    const branchIndex = siblings.findIndex((item) => item.id === edge.id);
    const handles = getEdgeHandlesForDirection(
      nodeMap.get(edge.source),
      nodeMap.get(edge.target),
      direction,
      Math.max(0, branchIndex),
      siblings.length
    );

    return {
      ...edge,
      ...(handles.sourceHandle ? { sourceHandle: handles.sourceHandle } : {}),
      ...(handles.targetHandle ? { targetHandle: handles.targetHandle } : {}),
    };
  });

  const orderedNodes = nodes.map((node) => positionedById.get(node.id) ?? node);

  return {
    nodes: orderedNodes,
    edges: nextEdges,
  };
}
