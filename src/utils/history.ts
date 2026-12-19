import type { FlowEdge, FlowNode, HistorySnapshot } from '../types/flow.ts';
import {
  cloneSnapshot,
  MAX_HISTORY_LENGTH,
  pushHistory,
} from './flowGraph.ts';

export interface HistoryState {
  past: HistorySnapshot[];
  future: HistorySnapshot[];
}

export function recordHistory(
  history: HistoryState,
  currentNodes: FlowNode[],
  currentEdges: FlowEdge[],
  limit = MAX_HISTORY_LENGTH
): HistoryState {
  return {
    past: pushHistory(
      history.past,
      cloneSnapshot(currentNodes, currentEdges),
      limit
    ),
    future: [],
  };
}

export function applyUndo(
  history: HistoryState,
  currentNodes: FlowNode[],
  currentEdges: FlowEdge[],
  limit = MAX_HISTORY_LENGTH
): {
  changed: boolean;
  nodes: FlowNode[];
  edges: FlowEdge[];
  history: HistoryState;
} {
  if (history.past.length === 0) {
    return { changed: false, nodes: currentNodes, edges: currentEdges, history };
  }

  const previous = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  const nextFuture = pushHistory(
    history.future,
    cloneSnapshot(currentNodes, currentEdges),
    limit
  );

  return {
    changed: true,
    nodes: previous.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data },
      selected: false,
    })),
    edges: previous.edges.map((edge) => ({
      ...edge,
      data: edge.data ? { ...edge.data } : undefined,
      selected: false,
    })),
    history: {
      past: nextPast,
      future: nextFuture,
    },
  };
}

export function applyRedo(
  history: HistoryState,
  currentNodes: FlowNode[],
  currentEdges: FlowEdge[],
  limit = MAX_HISTORY_LENGTH
): {
  changed: boolean;
  nodes: FlowNode[];
  edges: FlowEdge[];
  history: HistoryState;
} {
  if (history.future.length === 0) {
    return { changed: false, nodes: currentNodes, edges: currentEdges, history };
  }

  const next = history.future[history.future.length - 1];
  const nextFuture = history.future.slice(0, -1);
  const nextPast = pushHistory(
    history.past,
    cloneSnapshot(currentNodes, currentEdges),
    limit
  );

  return {
    changed: true,
    nodes: next.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data },
      selected: false,
    })),
    edges: next.edges.map((edge) => ({
      ...edge,
      data: edge.data ? { ...edge.data } : undefined,
      selected: false,
    })),
    history: {
      past: nextPast,
      future: nextFuture,
    },
  };
}
