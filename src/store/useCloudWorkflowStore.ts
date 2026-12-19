import { create } from 'zustand';
import {
  workflowService,
  type CreateWorkflowInput,
  type UpdateWorkflowInput,
  type WorkflowServiceResult,
} from '@/services/workflowService';
import type { WorkflowRecord } from '@/types/workflow';
import {
  SaveQueueCoordinator,
  type CloudSyncStatus,
  type CloudWorkflowRecord,
} from '@/utils/cloudSync';

interface CloudSaveSnapshot extends UpdateWorkflowInput {
  workflowId: string;
  userId: string;
  forceOverwrite?: boolean;
}

interface CloudWorkflowState {
  workflows: CloudWorkflowRecord[];
  loadedForUserId: string | null;
  loading: boolean;
  error: string | null;

  // Active editor sync tracking
  activeWorkflowId: string | null;
  activeExpectedUpdatedAt: string | null;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  conflictServerWorkflow: CloudWorkflowRecord | null;

  // Actions
  fetchWorkflows: (userId: string) => Promise<void>;
  createWorkflow: (
    userId: string,
    input: CreateWorkflowInput
  ) => Promise<WorkflowServiceResult<CloudWorkflowRecord>>;
  renameWorkflow: (
    userId: string,
    workflowId: string,
    name: string
  ) => Promise<WorkflowServiceResult<CloudWorkflowRecord>>;
  duplicateWorkflow: (
    userId: string,
    workflowId: string
  ) => Promise<WorkflowServiceResult<CloudWorkflowRecord>>;
  deleteWorkflow: (
    userId: string,
    workflowId: string
  ) => Promise<WorkflowServiceResult<void>>;
  importGuestWorkflows: (
    userId: string,
    guestWorkflows: WorkflowRecord[]
  ) => Promise<{
    imported: Array<{ guestId: string; cloudWorkflow: CloudWorkflowRecord }>;
    failed: Array<{ guestId: string; name: string; error: string }>;
  }>;

  // Active editor sync actions
  setActiveWorkflowMeta: (workflow: CloudWorkflowRecord | null) => void;
  markUnsaved: () => void;
  saveActiveWorkflow: (
    revision: number,
    snapshot: CloudSaveSnapshot
  ) => Promise<void>;
  clearConflict: () => void;
  reset: () => void;
}

let activeCoordinator: SaveQueueCoordinator<
  CloudSaveSnapshot,
  WorkflowServiceResult<CloudWorkflowRecord>
> | null = null;

function getCoordinator(
  getState: () => CloudWorkflowState,
  setState: (partial: Partial<CloudWorkflowState>) => void
) {
  if (!activeCoordinator) {
    activeCoordinator = new SaveQueueCoordinator({
      maxRetries: 2,
      retryDelayMs: 600,
      shouldRetry: (result) => !result.ok && result.code === 'network',
      performSave: async (snapshot) => {
        const state = getState();
        // If another workflow became active, abort stale write
        if (state.activeWorkflowId !== snapshot.workflowId) {
          return {
            ok: false,
            code: 'invalid',
            error: 'Workflow changed before save completed.',
          };
        }

        const expectedUpdatedAt = snapshot.forceOverwrite
          ? state.conflictServerWorkflow?.updatedAt ??
            state.activeExpectedUpdatedAt
          : state.activeExpectedUpdatedAt;

        setState({ syncStatus: 'saving', syncError: null });

        return workflowService.updateWorkflow(
          snapshot.workflowId,
          snapshot.userId,
          {
            name: snapshot.name,
            description: snapshot.description,
            nodes: snapshot.nodes,
            edges: snapshot.edges,
            viewport: snapshot.viewport,
          },
          expectedUpdatedAt
        );
      },
      onResult: (result, _revision, isLatest) => {
        if (result.ok) {
          const updated = result.data;
          const prev = getState();
          const nextWorkflows = prev.workflows.some((w) => w.id === updated.id)
            ? prev.workflows.map((w) => (w.id === updated.id ? updated : w))
            : [updated, ...prev.workflows];

          setState({
            workflows: nextWorkflows,
            activeExpectedUpdatedAt:
              prev.activeWorkflowId === updated.id
                ? updated.updatedAt
                : prev.activeExpectedUpdatedAt,
            lastSyncedAt: updated.updatedAt,
            conflictServerWorkflow: null,
            ...(isLatest ? { syncStatus: 'saved', syncError: null } : {}),
          });
          return;
        }

        if (result.code === 'conflict') {
          setState({
            syncStatus: 'conflict',
            syncError: result.error,
            conflictServerWorkflow: result.serverWorkflow ?? null,
          });
          return;
        }

        if (result.code === 'invalid') {
          return;
        }

        setState({
          syncStatus: 'error',
          syncError: result.error,
        });
      },
    });
  }

  return activeCoordinator;
}

export const useCloudWorkflowStore = create<CloudWorkflowState>((set, get) => ({
  workflows: [],
  loadedForUserId: null,
  loading: false,
  error: null,

  activeWorkflowId: null,
  activeExpectedUpdatedAt: null,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
  conflictServerWorkflow: null,

  fetchWorkflows: async (userId) => {
    set({ loading: true, error: null });
    const result = await workflowService.listWorkflows(userId);
    if (!result.ok) {
      set({
        loading: false,
        error: result.error,
        loadedForUserId: userId,
      });
      return;
    }

    set({
      workflows: result.data,
      loading: false,
      error: null,
      loadedForUserId: userId,
    });
  },

  createWorkflow: async (userId, input) => {
    const result = await workflowService.createWorkflow(userId, input);
    if (result.ok) {
      set((state) => ({
        workflows: [result.data, ...state.workflows],
        error: null,
      }));
    }
    return result;
  },

  renameWorkflow: async (userId, workflowId, name) => {
    const result = await workflowService.renameWorkflow(
      workflowId,
      userId,
      name
    );
    if (result.ok) {
      set((state) => ({
        workflows: state.workflows.map((wf) =>
          wf.id === workflowId ? result.data : wf
        ),
        ...(state.activeWorkflowId === workflowId
          ? {
              activeExpectedUpdatedAt: result.data.updatedAt,
              lastSyncedAt: result.data.updatedAt,
            }
          : {}),
      }));
    }
    return result;
  },

  duplicateWorkflow: async (userId, workflowId) => {
    const source = get().workflows.find((wf) => wf.id === workflowId);
    if (!source) {
      return {
        ok: false,
        code: 'not_found',
        error: 'Workflow not found.',
      };
    }
    const result = await workflowService.duplicateWorkflow(source, userId);
    if (result.ok) {
      set((state) => ({
        workflows: [result.data, ...state.workflows],
      }));
    }
    return result;
  },

  deleteWorkflow: async (userId, workflowId) => {
    const result = await workflowService.deleteWorkflow(workflowId, userId);
    if (result.ok) {
      set((state) => ({
        workflows: state.workflows.filter((wf) => wf.id !== workflowId),
        ...(state.activeWorkflowId === workflowId
          ? {
              activeWorkflowId: null,
              activeExpectedUpdatedAt: null,
              syncStatus: 'idle',
              syncError: null,
              conflictServerWorkflow: null,
            }
          : {}),
      }));
    }
    return result;
  },

  importGuestWorkflows: async (userId, guestWorkflows) => {
    const outcome = await workflowService.importGuestWorkflows(
      userId,
      guestWorkflows
    );
    if (outcome.imported.length > 0) {
      const added = outcome.imported.map((item) => item.cloudWorkflow);
      set((state) => ({
        workflows: [...added, ...state.workflows],
      }));
    }
    return outcome;
  },

  setActiveWorkflowMeta: (workflow) => {
    activeCoordinator?.reset();
    if (!workflow) {
      set({
        activeWorkflowId: null,
        activeExpectedUpdatedAt: null,
        syncStatus: 'idle',
        syncError: null,
        lastSyncedAt: null,
        conflictServerWorkflow: null,
      });
      return;
    }

    set((state) => ({
      activeWorkflowId: workflow.id,
      activeExpectedUpdatedAt: workflow.updatedAt,
      syncStatus: 'saved',
      syncError: null,
      lastSyncedAt: workflow.updatedAt,
      conflictServerWorkflow: null,
      workflows: state.workflows.some((wf) => wf.id === workflow.id)
        ? state.workflows.map((wf) => (wf.id === workflow.id ? workflow : wf))
        : [workflow, ...state.workflows],
    }));
  },

  markUnsaved: () =>
    set((state) => {
      if (state.syncStatus === 'conflict') return {};
      return { syncStatus: 'unsaved', syncError: null };
    }),

  saveActiveWorkflow: async (revision, snapshot) => {
    const coordinator = getCoordinator(get, set);
    await coordinator.enqueue({ revision, snapshot });
  },

  clearConflict: () =>
    set({
      conflictServerWorkflow: null,
      syncError: null,
      syncStatus: 'saved',
    }),

  reset: () => {
    activeCoordinator?.reset();
    set({
      workflows: [],
      loadedForUserId: null,
      loading: false,
      error: null,
      activeWorkflowId: null,
      activeExpectedUpdatedAt: null,
      syncStatus: 'idle',
      syncError: null,
      lastSyncedAt: null,
      conflictServerWorkflow: null,
    });
  },
}));
