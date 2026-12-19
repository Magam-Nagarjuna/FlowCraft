import type { Connection } from '@xyflow/react';
import type {
  AccentColor,
  FlowEdge,
  FlowNode,
  FlowNodeData,
  FlowNodeType,
  HistorySnapshot,
} from '../types/flow.ts';

export const MAX_HISTORY_LENGTH = 50;
export const DND_MIME_TYPE = 'application/x-flowcraft-node';

export type EdgeStyleType = 'smoothstep' | 'straight' | 'default';

export interface EdgeStyleOption {
  value: EdgeStyleType;
  label: string;
}

export const EDGE_STYLE_OPTIONS: EdgeStyleOption[] = [
  { value: 'smoothstep', label: 'Smooth Step' },
  { value: 'straight', label: 'Straight' },
  { value: 'default', label: 'Bezier' },
];

export const DECISION_BRANCH_PRESETS = ['Yes', 'No', 'Retry', 'Error'] as const;

export const DEFAULT_NODE_CONFIG: Record<
  FlowNodeType,
  { label: string; description: string; color: AccentColor }
> = {
  start: {
    label: 'Start',
    description: 'Entry trigger',
    color: 'emerald',
  },
  end: {
    label: 'End',
    description: 'Workflow complete',
    color: 'rose',
  },
  process: {
    label: 'Process Step',
    description: 'Describe this action',
    color: 'indigo',
  },
  decision: {
    label: 'Condition?',
    description: 'Evaluate branch rule',
    color: 'amber',
  },
  io: {
    label: 'Input / Output',
    description: 'External data exchange',
    color: 'sky',
  },
  database: {
    label: 'Database',
    description: 'Read or write records',
    color: 'violet',
  },
  note: {
    label: 'Note',
    description: 'Add contextual notes for your team.',
    color: 'slate',
  },
};

export interface ConnectionValidationResult {
  valid: boolean;
  reason?: string;
}

let fallbackCounter = 0;

export function createNodeId(type: FlowNodeType): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return `${type}-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  fallbackCounter += 1;
  return `${type}-${Date.now().toString(36)}-${fallbackCounter}`;
}

export function createEdgeId(
  source: string,
  target: string,
  sourceHandle?: string | null,
  targetHandle?: string | null
): string {
  const from = sourceHandle ? `${source}:${sourceHandle}` : source;
  const to = targetHandle ? `${target}:${targetHandle}` : target;
  const suffix =
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 6)
      : String(++fallbackCounter);
  return `edge-${from}->${to}-${suffix}`;
}

export function createNode(
  type: FlowNodeType,
  position: { x: number; y: number },
  overrides?: Partial<Pick<FlowNodeData, 'label' | 'description' | 'color'>> & {
    id?: string;
    selected?: boolean;
  }
): FlowNode {
  const defaults = DEFAULT_NODE_CONFIG[type];
  return {
    id: overrides?.id ?? createNodeId(type),
    type,
    position: {
      x: Math.round(position.x),
      y: Math.round(position.y),
    },
    selected: overrides?.selected ?? false,
    data: {
      nodeType: type,
      label: overrides?.label ?? defaults.label,
      description: overrides?.description ?? defaults.description,
      color: overrides?.color ?? defaults.color,
    },
  };
}

/**
 * Creates a clean, detached copy of graph state for undo/redo snapshots.
 */
export function cloneSnapshot(
  nodes: FlowNode[],
  edges: FlowEdge[]
): HistorySnapshot {
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: { x: node.position.x, y: node.position.y },
      data: { ...node.data },
    })),
    edges: edges.map((edge) => ({
      ...edge,
      data: edge.data ? { ...edge.data } : undefined,
    })),
  };
}

/**
 * Appends a history snapshot while capping history at MAX_HISTORY_LENGTH.
 */
export function pushHistory(
  past: HistorySnapshot[],
  snapshot: HistorySnapshot,
  limit = MAX_HISTORY_LENGTH
): HistorySnapshot[] {
  const next = [...past, snapshot];
  if (next.length > limit) {
    return next.slice(next.length - limit);
  }
  return next;
}

/**
 * Returns true if any node was added/removed or changed coordinates.
 */
export function haveNodePositionsChanged(
  previous: FlowNode[],
  current: FlowNode[]
): boolean {
  if (previous.length !== current.length) return true;
  const prevById = new Map(previous.map((node) => [node.id, node.position]));
  for (const node of current) {
    const prevPos = prevById.get(node.id);
    if (!prevPos) return true;
    if (
      Math.round(prevPos.x) !== Math.round(node.position.x) ||
      Math.round(prevPos.y) !== Math.round(node.position.y)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Validates whether a proposed connection between two node handles is allowed.
 */
export function validateConnection(
  connection: Pick<
    Connection,
    'source' | 'target' | 'sourceHandle' | 'targetHandle'
  >,
  nodes: FlowNode[],
  edges: FlowEdge[]
): ConnectionValidationResult {
  const { source, target, sourceHandle, targetHandle } = connection;

  if (!source || !target) {
    return { valid: false, reason: 'Missing source or target node.' };
  }

  if (source === target) {
    return { valid: false, reason: 'Self-connections are not allowed.' };
  }

  const sourceNode = nodes.find((node) => node.id === source);
  const targetNode = nodes.find((node) => node.id === target);

  if (!sourceNode || !targetNode) {
    return { valid: false, reason: 'Connected node does not exist.' };
  }

  if (sourceNode.data.nodeType === 'note' || targetNode.data.nodeType === 'note') {
    return { valid: false, reason: 'Text notes cannot be connected.' };
  }

  if (sourceNode.data.nodeType === 'end') {
    return { valid: false, reason: 'End nodes cannot have outgoing connections.' };
  }

  if (targetNode.data.nodeType === 'start') {
    return { valid: false, reason: 'Start nodes cannot have incoming connections.' };
  }

  const normalizedSourceHandle = sourceHandle ?? null;
  const normalizedTargetHandle = targetHandle ?? null;

  const isDuplicate = edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourceHandle ?? null) === normalizedSourceHandle &&
      (edge.targetHandle ?? null) === normalizedTargetHandle
  );

  if (isDuplicate) {
    return { valid: false, reason: 'This connection already exists.' };
  }

  return { valid: true };
}

export function isValidFlowConnection(
  connection: Pick<
    Connection,
    'source' | 'target' | 'sourceHandle' | 'targetHandle'
  >,
  nodes: FlowNode[],
  edges: FlowEdge[]
): boolean {
  return validateConnection(connection, nodes, edges).valid;
}

export function addNodeToGraph(
  nodes: FlowNode[],
  edges: FlowEdge[],
  newNode: FlowNode
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const nextNodes = nodes.map((node) =>
    node.selected ? { ...node, selected: false } : node
  );
  const nextEdges = edges.map((edge) =>
    edge.selected ? { ...edge, selected: false } : edge
  );
  return {
    nodes: [...nextNodes, { ...newNode, selected: true }],
    edges: nextEdges,
  };
}

export function updateNodeDataInGraph(
  nodes: FlowNode[],
  nodeId: string,
  patch: Partial<Pick<FlowNodeData, 'label' | 'description' | 'color'>>
): { nodes: FlowNode[]; changed: boolean } {
  let changed = false;
  const nextNodes = nodes.map((node) => {
    if (node.id !== nodeId) return node;
    const nextLabel = patch.label !== undefined ? patch.label : node.data.label;
    const nextDescription =
      patch.description !== undefined ? patch.description : node.data.description;
    const nextColor = patch.color !== undefined ? patch.color : node.data.color;

    if (
      nextLabel === node.data.label &&
      nextDescription === node.data.description &&
      nextColor === node.data.color
    ) {
      return node;
    }

    changed = true;
    return {
      ...node,
      data: {
        ...node.data,
        label: nextLabel,
        description: nextDescription,
        color: nextColor,
      },
    };
  });

  return { nodes: changed ? nextNodes : nodes, changed };
}

export function duplicateNodesInGraph(
  nodes: FlowNode[],
  edges: FlowEdge[],
  targetNodeIds: string[],
  offset = { x: 40, y: 40 }
): {
  nodes: FlowNode[];
  edges: FlowEdge[];
  duplicatedIds: string[];
} {
  const idSet = new Set(targetNodeIds);
  const targets = nodes.filter((node) => idSet.has(node.id));
  if (targets.length === 0) {
    return { nodes, edges, duplicatedIds: [] };
  }

  const duplicates = targets.map((node) =>
    createNode(
      node.data.nodeType,
      {
        x: node.position.x + offset.x,
        y: node.position.y + offset.y,
      },
      {
        label: node.data.label.endsWith(' (Copy)')
          ? node.data.label
          : `${node.data.label} (Copy)`,
        description: node.data.description,
        color: node.data.color,
        selected: true,
      }
    )
  );

  const deselectedNodes = nodes.map((node) =>
    node.selected ? { ...node, selected: false } : node
  );
  const deselectedEdges = edges.map((edge) =>
    edge.selected ? { ...edge, selected: false } : edge
  );

  return {
    nodes: [...deselectedNodes, ...duplicates],
    edges: deselectedEdges,
    duplicatedIds: duplicates.map((node) => node.id),
  };
}

export function deleteElementsFromGraph(
  nodes: FlowNode[],
  edges: FlowEdge[],
  nodeIdsToDelete: string[],
  edgeIdsToDelete: string[]
): { nodes: FlowNode[]; edges: FlowEdge[]; changed: boolean } {
  const nodeIdSet = new Set(nodeIdsToDelete);
  const edgeIdSet = new Set(edgeIdsToDelete);

  const nextNodes = nodes.filter((node) => !nodeIdSet.has(node.id));
  const nextEdges = edges.filter(
    (edge) =>
      !edgeIdSet.has(edge.id) &&
      !nodeIdSet.has(edge.source) &&
      !nodeIdSet.has(edge.target)
  );

  const changed =
    nextNodes.length !== nodes.length || nextEdges.length !== edges.length;

  return {
    nodes: changed ? nextNodes : nodes,
    edges: changed ? nextEdges : edges,
    changed,
  };
}

export function createEdgeFromConnection(
  connection: Connection,
  nodes: FlowNode[],
  edges: FlowEdge[],
  defaultType: EdgeStyleType = 'smoothstep'
): { edges: FlowEdge[]; addedEdge: FlowEdge | null; reason?: string } {
  const validation = validateConnection(connection, nodes, edges);
  if (!validation.valid) {
    return { edges, addedEdge: null, reason: validation.reason };
  }

  const newEdge: FlowEdge = {
    id: createEdgeId(
      connection.source,
      connection.target,
      connection.sourceHandle,
      connection.targetHandle
    ),
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? undefined,
    targetHandle: connection.targetHandle ?? undefined,
    type: defaultType,
    animated: false,
    selected: true,
  };

  const deselected = edges.map((edge) =>
    edge.selected ? { ...edge, selected: false } : edge
  );

  return {
    edges: [...deselected, newEdge],
    addedEdge: newEdge,
  };
}

export function updateEdgeInGraph(
  edges: FlowEdge[],
  edgeId: string,
  patch: Partial<{ label: string; type: EdgeStyleType; animated: boolean }>
): { edges: FlowEdge[]; changed: boolean } {
  let changed = false;
  const nextEdges = edges.map((edge) => {
    if (edge.id !== edgeId) return edge;
    const currentLabel = typeof edge.label === 'string' ? edge.label : '';
    const nextLabel = patch.label !== undefined ? patch.label : currentLabel;
    const nextType = patch.type !== undefined ? patch.type : edge.type;
    const nextAnimated =
      patch.animated !== undefined ? patch.animated : Boolean(edge.animated);

    if (
      nextLabel === currentLabel &&
      nextType === edge.type &&
      nextAnimated === Boolean(edge.animated)
    ) {
      return edge;
    }

    changed = true;
    return {
      ...edge,
      label: nextLabel || undefined,
      type: nextType,
      animated: nextAnimated,
    };
  });

  return { edges: changed ? nextEdges : edges, changed };
}
