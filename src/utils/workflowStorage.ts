import {
  WORKFLOW_SCHEMA_VERSION,
  type WorkflowLibraryState,
  type WorkflowRecord,
} from '../types/workflow.ts';
import {
  serializeWorkflow,
  validateAndParseWorkflow,
} from './workflowSchema.ts';

export const WORKFLOW_LIBRARY_KEY = 'flowcraft-library-v1';
export const CORRUPTED_BACKUP_KEY = 'flowcraft-library-corrupted-backup';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export type LoadLibraryResult =
  | { status: 'empty' }
  | { status: 'ok'; library: WorkflowLibraryState }
  | { status: 'corrupted'; message: string; rawData: string };

export type SaveLibraryResult =
  | { ok: true }
  | { ok: false; reason: 'quota' | 'unavailable' | 'error'; message: string };

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22 ||
      error.code === 1014
    );
  }
  return false;
}

/**
 * Safely loads the versioned workflow library from storage.
 * Never silently overwrites corrupted or incompatible data.
 */
export function loadWorkflowLibrary(
  storage: StorageLike | null = getDefaultStorage()
): LoadLibraryResult {
  if (!storage) return { status: 'empty' };

  let raw: string | null = null;
  try {
    raw = storage.getItem(WORKFLOW_LIBRARY_KEY);
  } catch {
    return { status: 'empty' };
  }

  if (!raw) return { status: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    preserveCorruptedBackup(storage, raw);
    return {
      status: 'corrupted',
      message:
        'Saved workflow data could not be parsed (corrupted JSON). A backup copy was kept in browser storage.',
      rawData: raw,
    };
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as Record<string, unknown>).schemaVersion !== WORKFLOW_SCHEMA_VERSION
  ) {
    preserveCorruptedBackup(storage, raw);
    return {
      status: 'corrupted',
      message: `Saved workflow data uses an incompatible schema version. A backup copy was preserved.`,
      rawData: raw,
    };
  }

  const candidate = parsed as Record<string, unknown>;
  if (!Array.isArray(candidate.workflows) || candidate.workflows.length === 0) {
    preserveCorruptedBackup(storage, raw);
    return {
      status: 'corrupted',
      message: 'Saved workflow library is empty or malformed. A backup copy was preserved.',
      rawData: raw,
    };
  }

  const validWorkflows: WorkflowRecord[] = [];
  const seenIds = new Set<string>();

  for (const entry of candidate.workflows) {
    const validated = validateAndParseWorkflow(entry);
    if (!validated.ok) {
      preserveCorruptedBackup(storage, raw);
      return {
        status: 'corrupted',
        message: `Saved workflow failed validation (${validated.error}). A backup copy was preserved.`,
        rawData: raw,
      };
    }
    if (seenIds.has(validated.workflow.id)) continue;
    seenIds.add(validated.workflow.id);
    validWorkflows.push(validated.workflow);
  }

  if (validWorkflows.length === 0) {
    preserveCorruptedBackup(storage, raw);
    return {
      status: 'corrupted',
      message: 'No valid workflows were found in saved storage. A backup copy was preserved.',
      rawData: raw,
    };
  }

  const requestedActiveId =
    typeof candidate.activeWorkflowId === 'string'
      ? candidate.activeWorkflowId
      : '';
  const activeWorkflowId = seenIds.has(requestedActiveId)
    ? requestedActiveId
    : validWorkflows[0].id;

  return {
    status: 'ok',
    library: {
      schemaVersion: WORKFLOW_SCHEMA_VERSION,
      activeWorkflowId,
      workflows: validWorkflows,
    },
  };
}

function preserveCorruptedBackup(storage: StorageLike, raw: string): void {
  try {
    storage.setItem(CORRUPTED_BACKUP_KEY, raw);
  } catch {
    // Ignore backup failure if quota is full
  }
}

export function saveWorkflowLibrary(
  library: WorkflowLibraryState,
  storage: StorageLike | null = getDefaultStorage()
): SaveLibraryResult {
  if (!storage) {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'Browser localStorage is unavailable.',
    };
  }

  const payload: WorkflowLibraryState = {
    schemaVersion: WORKFLOW_SCHEMA_VERSION,
    activeWorkflowId: library.activeWorkflowId,
    workflows: library.workflows.map(serializeWorkflow),
  };

  try {
    storage.setItem(WORKFLOW_LIBRARY_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) {
      return {
        ok: false,
        reason: 'quota',
        message:
          'Storage quota exceeded. Export and remove old workflows to free up space.',
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: 'Failed to save workflow to browser storage.',
    };
  }
}

export function readCorruptedBackup(
  storage: StorageLike | null = getDefaultStorage()
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(CORRUPTED_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function clearCorruptedBackup(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(CORRUPTED_BACKUP_KEY);
  } catch {
    // Ignore
  }
}
