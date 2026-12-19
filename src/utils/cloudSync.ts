import type { FlowEdge, FlowNode } from '../types/flow.ts';
import {
  WORKFLOW_SCHEMA_VERSION,
  type WorkflowRecord,
  type WorkflowViewport,
} from '../types/workflow.ts';
import {
  DEFAULT_VIEWPORT,
  sanitizeText,
  serializeEdges,
  serializeNodes,
  validateAndParseWorkflow,
} from './workflowSchema.ts';

export interface CloudWorkflowRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  nodes: unknown;
  edges: unknown;
  viewport: unknown;
  schema_version: number;
  created_at: string;
  updated_at: string;
}

export interface CloudWorkflowRecord extends WorkflowRecord {
  userId: string;
  description: string;
}

export type CloudSyncStatus =
  | 'idle'
  | 'saved'
  | 'saving'
  | 'unsaved'
  | 'error'
  | 'conflict';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function generateUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  // Fallback RFC4122 v4 generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

/**
 * Validates and sanitizes a workflow row retrieved from Supabase before loading it into the editor.
 */
export function parseCloudWorkflowRow(
  row: CloudWorkflowRow
): { ok: true; workflow: CloudWorkflowRecord } | { ok: false; error: string } {
  if (!row || typeof row !== 'object') {
    return { ok: false, error: 'Malformed workflow record returned from server.' };
  }

  const parsed = validateAndParseWorkflow({
    schemaVersion: row.schema_version ?? WORKFLOW_SCHEMA_VERSION,
    id: row.id,
    name: row.name,
    nodes: row.nodes,
    edges: row.edges,
    viewport: row.viewport ?? DEFAULT_VIEWPORT,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  return {
    ok: true,
    workflow: {
      ...parsed.workflow,
      userId: row.user_id,
      description: sanitizeText(row.description ?? '', 1000),
    },
  };
}

export interface WorkflowWritePayload {
  name: string;
  description: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: WorkflowViewport;
  schema_version: number;
}

export function toWorkflowWritePayload(input: {
  name: string;
  description?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: WorkflowViewport;
}): WorkflowWritePayload {
  const safeName = sanitizeText(input.name, 120).trim() || 'Untitled Workflow';
  return {
    name: safeName,
    description: sanitizeText(input.description ?? '', 1000),
    nodes: serializeNodes(input.nodes),
    edges: serializeEdges(input.edges),
    viewport: {
      x: Number.isFinite(input.viewport.x) ? input.viewport.x : 0,
      y: Number.isFinite(input.viewport.y) ? input.viewport.y : 0,
      zoom: Number.isFinite(input.viewport.zoom)
        ? Math.min(2, Math.max(0.2, input.viewport.zoom))
        : 1,
    },
    schema_version: WORKFLOW_SCHEMA_VERSION,
  };
}

export function getImportedGuestStorageKey(userId: string): string {
  return `flowcraft-imported-guest-ids:${userId}`;
}

export function readImportedGuestIds(
  userId: string,
  storage: Pick<Storage, 'getItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null
): Set<string> {
  if (!storage || !userId) return new Set();
  try {
    const raw = storage.getItem(getImportedGuestStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function writeImportedGuestIds(
  userId: string,
  ids: Set<string>,
  storage: Pick<Storage, 'setItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage || !userId) return;
  try {
    storage.setItem(
      getImportedGuestStorageKey(userId),
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage quota errors for import tracking
  }
}

export function filterPendingGuestImports(
  guestWorkflows: WorkflowRecord[],
  alreadyImportedIds: Set<string>
): WorkflowRecord[] {
  return guestWorkflows.filter((wf) => !alreadyImportedIds.has(wf.id));
}

export function isLikelyNetworkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('timeout') ||
    lower.includes('load failed') ||
    lower.includes('offline')
  );
}

/**
 * Pure serialized save coordinator preventing overlapping requests and stale writes.
 * Used by both the live cloud autosave hook and unit tests.
 */
export interface SaveRequest<TSnapshot> {
  revision: number;
  snapshot: TSnapshot;
}

export interface SaveCoordinatorOptions<TSnapshot, TResult> {
  performSave: (snapshot: TSnapshot) => Promise<TResult>;
  onResult: (result: TResult, revision: number, isLatest: boolean) => void;
  shouldRetry?: (result: TResult, attempt: number) => boolean;
  maxRetries?: number;
  retryDelayMs?: number;
}

export class SaveQueueCoordinator<TSnapshot, TResult> {
  private inFlight = false;
  private latestRevision = 0;
  private pending: SaveRequest<TSnapshot> | null = null;
  private readonly options: SaveCoordinatorOptions<TSnapshot, TResult>;

  constructor(options: SaveCoordinatorOptions<TSnapshot, TResult>) {
    this.options = options;
  }

  public isBusy(): boolean {
    return this.inFlight;
  }

  public enqueue(request: SaveRequest<TSnapshot>): Promise<void> {
    if (request.revision < this.latestRevision) {
      // Drop stale revision older than what was already queued/saved
      return Promise.resolve();
    }
    this.latestRevision = request.revision;
    this.pending = request;

    if (this.inFlight) {
      return Promise.resolve();
    }

    return this.drain();
  }

  public reset(): void {
    this.pending = null;
    this.latestRevision = 0;
  }

  private async drain(): Promise<void> {
    this.inFlight = true;
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelay = this.options.retryDelayMs ?? 300;

    try {
      while (this.pending) {
        const current = this.pending;
        this.pending = null;

        let attempt = 0;
        let result: TResult;

        while (true) {
          result = await this.options.performSave(current.snapshot);
          const canRetry =
            attempt < maxRetries &&
            this.pending === null &&
            Boolean(this.options.shouldRetry?.(result, attempt));
          if (!canRetry) break;
          attempt += 1;
          await new Promise<void>((resolve) =>
            setTimeout(resolve, baseDelay * attempt)
          );
        }

        const isLatest =
          this.pending === null && current.revision >= this.latestRevision;
        this.options.onResult(result, current.revision, isLatest);
      }
    } finally {
      this.inFlight = false;
    }
  }
}
