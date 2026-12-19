import type { AccentColor, FlowEdge, FlowNode, FlowNodeType } from '../types/flow.ts';
import {
  WORKFLOW_SCHEMA_VERSION,
  type WorkflowRecord,
  type WorkflowViewport,
} from '../types/workflow.ts';
import type { EdgeStyleType } from './flowGraph.ts';

const VALID_NODE_TYPES = new Set<FlowNodeType>([
  'start',
  'end',
  'process',
  'decision',
  'io',
  'database',
  'note',
]);

const VALID_ACCENT_COLORS = new Set<AccentColor>([
  'emerald',
  'rose',
  'indigo',
  'amber',
  'sky',
  'violet',
  'slate',
]);

const VALID_EDGE_TYPES = new Set<EdgeStyleType>([
  'smoothstep',
  'straight',
  'default',
]);

export const DEFAULT_VIEWPORT: WorkflowViewport = { x: 0, y: 0, zoom: 1 };

let fallbackIdCounter = 0;

export function createWorkflowId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return `wf-${globalThis.crypto.randomUUID().slice(0, 12)}`;
  }
  fallbackIdCounter += 1;
  return `wf-${Date.now().toString(36)}-${fallbackIdCounter}`;
}

export function sanitizeText(value: unknown, maxLength = 240): string {
  if (typeof value !== 'string') return '';
  // Remove ASCII control characters except newline (10) and tab (9)
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      code === 9 ||
      code === 10 ||
      (code >= 32 && code !== 127)
    ) {
      cleaned += value[i];
    }
  }
  return cleaned.slice(0, maxLength);
}

export function slugifyFilename(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'flowcraft-workflow';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeViewport(raw: unknown): WorkflowViewport {
  if (!isPlainObject(raw)) return { ...DEFAULT_VIEWPORT };
  const x = isFiniteNumber(raw.x) ? raw.x : 0;
  const y = isFiniteNumber(raw.y) ? raw.y : 0;
  const zoom = isFiniteNumber(raw.zoom)
    ? Math.min(2, Math.max(0.2, raw.zoom))
    : 1;
  return { x, y, zoom };
}

function sanitizeIsoTimestamp(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? fallback : new Date(parsed).toISOString();
}

export function serializeNodes(nodes: FlowNode[]): FlowNode[] {
  return nodes.map((node) => ({
    id: node.id,
    type: node.data.nodeType,
    position: {
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    },
    data: {
      nodeType: node.data.nodeType,
      label: sanitizeText(node.data.label, 160),
      description:
        node.data.description !== undefined
          ? sanitizeText(node.data.description, 1000)
          : undefined,
      color: VALID_ACCENT_COLORS.has(node.data.color)
        ? node.data.color
        : 'indigo',
    },
  }));
}

export function serializeEdges(edges: FlowEdge[]): FlowEdge[] {
  return edges.map((edge) => {
    const edgeType: EdgeStyleType =
      typeof edge.type === 'string' && VALID_EDGE_TYPES.has(edge.type as EdgeStyleType)
        ? (edge.type as EdgeStyleType)
        : 'smoothstep';
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
      ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
      type: edgeType,
      ...(typeof edge.label === 'string' && edge.label.trim()
        ? { label: sanitizeText(edge.label, 80) }
        : {}),
      ...(edge.animated ? { animated: true } : {}),
    };
  });
}

export function serializeWorkflow(record: WorkflowRecord): WorkflowRecord {
  return {
    schemaVersion: WORKFLOW_SCHEMA_VERSION,
    id: record.id,
    name: sanitizeText(record.name, 120).trim() || 'Untitled Workflow',
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    nodes: serializeNodes(record.nodes),
    edges: serializeEdges(record.edges),
    viewport: sanitizeViewport(record.viewport),
  };
}

export function createWorkflowRecord(
  name: string,
  nodes: FlowNode[],
  edges: FlowEdge[],
  viewport: WorkflowViewport = DEFAULT_VIEWPORT,
  overrides?: Partial<Pick<WorkflowRecord, 'id' | 'createdAt' | 'updatedAt'>>
): WorkflowRecord {
  const now = new Date().toISOString();
  return serializeWorkflow({
    schemaVersion: WORKFLOW_SCHEMA_VERSION,
    id: overrides?.id ?? createWorkflowId(),
    name,
    createdAt: overrides?.createdAt ?? now,
    updatedAt: overrides?.updatedAt ?? now,
    nodes,
    edges,
    viewport,
  });
}

export function duplicateWorkflowRecord(source: WorkflowRecord): WorkflowRecord {
  const baseName = source.name.endsWith(' (Copy)')
    ? source.name
    : `${source.name} (Copy)`;
  return createWorkflowRecord(
    baseName,
    source.nodes,
    source.edges,
    source.viewport
  );
}

export type ParseWorkflowResult =
  | { ok: true; workflow: WorkflowRecord }
  | { ok: false; error: string };

/**
 * Strictly validates and sanitizes a workflow object from JSON import or storage.
 */
export function validateAndParseWorkflow(raw: unknown): ParseWorkflowResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Workflow file must contain a JSON object.' };
  }

  if (raw.schemaVersion !== WORKFLOW_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schema version "${String(raw.schemaVersion)}". Expected version ${WORKFLOW_SCHEMA_VERSION}.`,
    };
  }

  if (!Array.isArray(raw.nodes)) {
    return { ok: false, error: 'Workflow is missing a valid "nodes" array.' };
  }

  if (!Array.isArray(raw.edges)) {
    return { ok: false, error: 'Workflow is missing a valid "edges" array.' };
  }

  const seenNodeIds = new Set<string>();
  const nodes: FlowNode[] = [];

  for (let index = 0; index < raw.nodes.length; index += 1) {
    const item = raw.nodes[index];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Node at index ${index} is not an object.` };
    }

    const id = sanitizeText(item.id, 120).trim();
    if (!id) {
      return { ok: false, error: `Node at index ${index} is missing a valid "id".` };
    }
    if (seenNodeIds.has(id)) {
      return { ok: false, error: `Duplicate node ID "${id}" found.` };
    }

    const nodeTypeCandidate =
      typeof item.type === 'string'
        ? item.type
        : isPlainObject(item.data) && typeof item.data.nodeType === 'string'
          ? item.data.nodeType
          : '';

    if (!VALID_NODE_TYPES.has(nodeTypeCandidate as FlowNodeType)) {
      return {
        ok: false,
        error: `Node "${id}" has unsupported type "${String(nodeTypeCandidate)}".`,
      };
    }

    if (
      !isPlainObject(item.position) ||
      !isFiniteNumber(item.position.x) ||
      !isFiniteNumber(item.position.y)
    ) {
      return {
        ok: false,
        error: `Node "${id}" has invalid position coordinates.`,
      };
    }

    const rawData = isPlainObject(item.data) ? item.data : {};
    const colorCandidate =
      typeof rawData.color === 'string' ? rawData.color : 'indigo';
    const color: AccentColor = VALID_ACCENT_COLORS.has(
      colorCandidate as AccentColor
    )
      ? (colorCandidate as AccentColor)
      : 'indigo';

    const label = sanitizeText(rawData.label, 160).trim() || 'Untitled Node';
    const description =
      typeof rawData.description === 'string'
        ? sanitizeText(rawData.description, 1000)
        : undefined;

    seenNodeIds.add(id);
    nodes.push({
      id,
      type: nodeTypeCandidate as FlowNodeType,
      position: { x: item.position.x, y: item.position.y },
      data: {
        nodeType: nodeTypeCandidate as FlowNodeType,
        label,
        description,
        color,
      },
    });
  }

  const seenEdgeIds = new Set<string>();
  const edges: FlowEdge[] = [];

  for (let index = 0; index < raw.edges.length; index += 1) {
    const item = raw.edges[index];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Edge at index ${index} is not an object.` };
    }

    const id = sanitizeText(item.id, 160).trim();
    if (!id) {
      return { ok: false, error: `Edge at index ${index} is missing a valid "id".` };
    }
    if (seenEdgeIds.has(id)) {
      return { ok: false, error: `Duplicate edge ID "${id}" found.` };
    }

    const source = sanitizeText(item.source, 120).trim();
    const target = sanitizeText(item.target, 120).trim();

    if (!source || !seenNodeIds.has(source)) {
      return {
        ok: false,
        error: `Edge "${id}" references missing source node "${source}".`,
      };
    }

    if (!target || !seenNodeIds.has(target)) {
      return {
        ok: false,
        error: `Edge "${id}" references missing target node "${target}".`,
      };
    }

    const edgeTypeCandidate =
      typeof item.type === 'string' ? item.type : 'smoothstep';
    const edgeType: EdgeStyleType = VALID_EDGE_TYPES.has(
      edgeTypeCandidate as EdgeStyleType
    )
      ? (edgeTypeCandidate as EdgeStyleType)
      : 'smoothstep';

    const sourceHandle =
      typeof item.sourceHandle === 'string' && item.sourceHandle.trim()
        ? sanitizeText(item.sourceHandle, 40).trim()
        : undefined;
    const targetHandle =
      typeof item.targetHandle === 'string' && item.targetHandle.trim()
        ? sanitizeText(item.targetHandle, 40).trim()
        : undefined;
    const label =
      typeof item.label === 'string' && item.label.trim()
        ? sanitizeText(item.label, 80)
        : undefined;

    seenEdgeIds.add(id);
    edges.push({
      id,
      source,
      target,
      ...(sourceHandle ? { sourceHandle } : {}),
      ...(targetHandle ? { targetHandle } : {}),
      type: edgeType,
      ...(label ? { label } : {}),
      ...(item.animated === true ? { animated: true } : {}),
    });
  }

  const now = new Date().toISOString();
  const id = sanitizeText(raw.id, 120).trim() || createWorkflowId();
  const name = sanitizeText(raw.name, 120).trim() || 'Imported Workflow';

  return {
    ok: true,
    workflow: {
      schemaVersion: WORKFLOW_SCHEMA_VERSION,
      id,
      name,
      createdAt: sanitizeIsoTimestamp(raw.createdAt, now),
      updatedAt: sanitizeIsoTimestamp(raw.updatedAt, now),
      nodes,
      edges,
      viewport: sanitizeViewport(raw.viewport),
    },
  };
}

export function parseWorkflowJson(jsonText: string): ParseWorkflowResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please select a valid FlowCraft JSON file.',
    };
  }
  return validateAndParseWorkflow(parsed);
}

export function exportWorkflowToJson(record: WorkflowRecord): string {
  return JSON.stringify(serializeWorkflow(record), null, 2);
}
