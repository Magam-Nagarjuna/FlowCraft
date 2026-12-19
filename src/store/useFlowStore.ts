import type {
  Connection,
  EdgeChangeset,
  NodeChangeset,
} from '@xyflow/react';
import { create } from 'zustand';
import { INITIAL_EDGES, INITIAL_NODES } from '@/data/initialFlow';
import type {
  FlowEdge,
  FlowNode,
  FlowNodeData,
  FlowNodeType,
  HistorySnapshot,
  ThemeMode,
} from '@/types/flow';
import {
  WORKFLOW_SCHEMA_VERSION,
  type SaveStatus,
  type WorkflowRecord,
  type WorkflowTemplate,
  type WorkflowViewport,
} from '@/types/workflow';
import {
  addNodeToGraph,
  cloneSnapshot,
  createEdgeFromConnection,
  createNode,
  deleteElementsFromGraph,
  duplicateNodesInGraph,
  haveNodePositionsChanged,
  isValidFlowConnection,
  updateEdgeInGraph,
  updateNodeDataInGraph,
  type EdgeStyleType,
} from '@/utils/flowGraph';
import { applyRedo, applyUndo, recordHistory } from '@/utils/history';
import {
  createWorkflowId,
  createWorkflowRecord,
  DEFAULT_VIEWPORT,
  duplicateWorkflowRecord,
  serializeEdges,
  serializeNodes,
} from '@/utils/workflowSchema';
import {
  clearCorruptedBackup,
  loadWorkflowLibrary,
  saveWorkflowLibrary,
} from '@/utils/workflowStorage';

const TEXT_EDIT_COALESCE_MS = 700;

interface TextEditMeta {
  key: string;
  at: number;
}

export interface ToastMessage {
  type: 'success' | 'error' | 'warning';
  message: string;
}

interface InitialBootstrap {
  workflows: WorkflowRecord[];
  activeWorkflow: WorkflowRecord;
  corruptedWarning: string | null;
  lastSavedAt: string | null;
}

function bootstrapLibrary(): InitialBootstrap {
  const loaded = loadWorkflowLibrary();
  if (loaded.status === 'ok') {
    const active =
      loaded.library.workflows.find(
        (wf) => wf.id === loaded.library.activeWorkflowId
      ) ?? loaded.library.workflows[0];
    return {
      workflows: loaded.library.workflows,
      activeWorkflow: active,
      corruptedWarning: null,
      lastSavedAt: active.updatedAt,
    };
  }

  const starter = createWorkflowRecord(
    'Checkout Payment Flow',
    INITIAL_NODES,
    INITIAL_EDGES,
    DEFAULT_VIEWPORT
  );

  return {
    workflows: [starter],
    activeWorkflow: starter,
    corruptedWarning: loaded.status === 'corrupted' ? loaded.message : null,
    lastSavedAt: null,
  };
}

function mergeActiveIntoLibrary(
  workflows: WorkflowRecord[],
  activeId: string,
  name: string,
  nodes: FlowNode[],
  edges: FlowEdge[],
  viewport: WorkflowViewport,
  touchTimestamp: boolean
): WorkflowRecord[] {
  const now = new Date().toISOString();
  return workflows.map((wf) => {
    if (wf.id !== activeId) return wf;
    return {
      ...wf,
      name,
      nodes: serializeNodes(nodes),
      edges: serializeEdges(edges),
      viewport: { ...viewport },
      updatedAt: touchTimestamp ? now : wf.updatedAt,
    };
  });
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('flowcraft-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

const initial = bootstrapLibrary();

interface FlowState {
  // Library & persistence metadata
  storageMode: 'local' | 'cloud';
  workflows: WorkflowRecord[];
  activeWorkflowId: string;
  projectName: string;
  projectDescription: string;
  viewport: WorkflowViewport;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: string | null;
  corruptedStorageWarning: string | null;
  autoSaveBlocked: boolean;
  revision: number;
  viewportSyncVersion: number;

  // Appearance & layout state
  theme: ThemeMode;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  showMiniMap: boolean;

  // Graph state
  nodes: FlowNode[];
  edges: FlowEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedNodeIds: string[];
  selectedEdgeIds: string[];

  // Transient feedback
  statusNotice: string | null;
  toast: ToastMessage | null;

  // Bounded history stack (max 50 operations; NOT persisted)
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  dragStartSnapshot: HistorySnapshot | null;
  lastTextEdit: TextEditMeta | null;

  // Metadata & UI actions
  setStorageMode: (mode: 'local' | 'cloud') => void;
  enterGuestMode: () => void;
  setProjectName: (name: string) => void;
  setProjectDescription: (description: string) => void;
  loadCloudWorkflowIntoCanvas: (workflow: {
    id: string;
    name: string;
    description?: string;
    nodes: FlowNode[];
    edges: FlowEdge[];
    viewport: WorkflowViewport;
    updatedAt: string;
  }) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleLeftSidebar: () => void;
  setLeftSidebarOpen: (open: boolean) => void;
  toggleRightSidebar: () => void;
  setRightSidebarOpen: (open: boolean) => void;
  toggleMiniMap: () => void;
  setStatusNotice: (message: string | null) => void;
  showToast: (toast: ToastMessage) => void;
  clearToast: () => void;

  // Viewport & persistence actions
  updateViewport: (viewport: WorkflowViewport, markDirty?: boolean) => void;
  saveCurrentWorkflow: (manual?: boolean) => boolean;
  dismissCorruptedStorageWarning: (resetAndClearBackup?: boolean) => void;

  // Workflow library management
  createNewWorkflow: (name?: string) => WorkflowRecord;
  createWorkflowFromTemplate: (template: WorkflowTemplate) => WorkflowRecord;
  switchWorkflow: (workflowId: string) => void;
  renameWorkflow: (workflowId: string, name: string) => void;
  duplicateWorkflow: (workflowId: string) => WorkflowRecord | null;
  deleteWorkflow: (workflowId: string) => void;
  importWorkflow: (workflow: WorkflowRecord) => WorkflowRecord;
  getCurrentWorkflowRecord: () => WorkflowRecord;

  // React Flow handlers
  onNodesChange: (changes: NodeChangeset<FlowNode>) => void;
  onEdgesChange: (changes: EdgeChangeset<FlowEdge>) => void;
  onNodeDragStart: () => void;
  onNodeDragStop: () => void;
  isValidConnection: (connection: Connection | FlowEdge) => boolean;
  onConnect: (connection: Connection) => void;
  setSelection: (nodeIds: string[], edgeIds: string[]) => void;
  focusElements: (nodeIds?: string[], edgeIds?: string[]) => void;

  // Node CRUD actions
  addNode: (type: FlowNodeType, position: { x: number; y: number }) => FlowNode;
  updateNodeData: (
    nodeId: string,
    patch: Partial<Pick<FlowNodeData, 'label' | 'description' | 'color'>>
  ) => void;
  duplicateSelectedNodes: (targetIds?: string[]) => void;
  deleteNodeById: (nodeId: string) => void;

  // Edge CRUD actions
  updateEdge: (
    edgeId: string,
    patch: Partial<{ label: string; type: EdgeStyleType; animated: boolean }>
  ) => void;
  deleteEdgeById: (edgeId: string) => void;

  // Bulk, layout & canvas actions
  deleteSelectedElements: () => void;
  selectAll: () => void;
  clearSelection: () => void;
  clearCanvas: () => void;
  applyAutoLayout: (nodes: FlowNode[], edges: FlowEdge[]) => void;

  // History actions
  undo: () => void;
  redo: () => void;
}

export const useFlowStore = create<FlowState>((set, get) => ({
  storageMode: 'local',
  workflows: initial.workflows,
  activeWorkflowId: initial.activeWorkflow.id,
  projectName: initial.activeWorkflow.name,
  projectDescription: '',
  viewport: { ...initial.activeWorkflow.viewport },
  saveStatus: initial.corruptedWarning ? 'error' : 'saved',
  saveError: initial.corruptedWarning,
  lastSavedAt: initial.lastSavedAt,
  corruptedStorageWarning: initial.corruptedWarning,
  autoSaveBlocked: Boolean(initial.corruptedWarning),
  revision: 0,
  viewportSyncVersion: 0,

  theme: getInitialTheme(),
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  showMiniMap: true,

  nodes: initial.activeWorkflow.nodes.map((node) => ({
    ...node,
    position: { ...node.position },
    data: { ...node.data },
  })),
  edges: initial.activeWorkflow.edges.map((edge) => ({ ...edge })),
  selectedNodeId: null,
  selectedEdgeId: null,
  selectedNodeIds: [],
  selectedEdgeIds: [],

  statusNotice: null,
  toast: null,

  past: [],
  future: [],
  dragStartSnapshot: null,
  lastTextEdit: null,

  setStorageMode: (mode) => set({ storageMode: mode }),

  enterGuestMode: () => {
    const freshGuest = bootstrapLibrary();
    set((state) => ({
      storageMode: 'local',
      workflows: freshGuest.workflows,
      activeWorkflowId: freshGuest.activeWorkflow.id,
      projectName: freshGuest.activeWorkflow.name,
      projectDescription: '',
      viewport: { ...freshGuest.activeWorkflow.viewport },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      nodes: freshGuest.activeWorkflow.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: freshGuest.activeWorkflow.edges.map((edge) => ({ ...edge })),
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: freshGuest.corruptedWarning ? 'error' : 'saved',
      saveError: freshGuest.corruptedWarning,
      lastSavedAt: freshGuest.lastSavedAt,
      corruptedStorageWarning: freshGuest.corruptedWarning,
      autoSaveBlocked: Boolean(freshGuest.corruptedWarning),
      statusNotice: null,
    }));
  },

  setProjectName: (name) => {
    const trimmed = name.trim() || 'Untitled Workflow';
    set((state) => {
      if (trimmed === state.projectName) return {};
      return {
        projectName: trimmed,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    });
  },

  setProjectDescription: (description) =>
    set((state) => {
      const next = description.slice(0, 1000);
      if (next === state.projectDescription) return {};
      return {
        projectDescription: next,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  loadCloudWorkflowIntoCanvas: (workflow) =>
    set((state) => ({
      storageMode: 'cloud',
      activeWorkflowId: workflow.id,
      projectName: workflow.name,
      projectDescription: workflow.description ?? '',
      nodes: workflow.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: workflow.edges.map((edge) => ({ ...edge })),
      viewport: { ...workflow.viewport },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'saved',
      saveError: null,
      lastSavedAt: workflow.updatedAt,
      statusNotice: null,
    })),

  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('flowcraft-theme', next);
      }
      return { theme: next };
    }),

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('flowcraft-theme', theme);
    }
    set({ theme });
  },

  toggleLeftSidebar: () =>
    set((state) => ({ leftSidebarOpen: !state.leftSidebarOpen })),

  setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),

  toggleRightSidebar: () =>
    set((state) => ({ rightSidebarOpen: !state.rightSidebarOpen })),

  setRightSidebarOpen: (open) => set({ rightSidebarOpen: open }),

  toggleMiniMap: () => set((state) => ({ showMiniMap: !state.showMiniMap })),

  setStatusNotice: (message) => set({ statusNotice: message }),

  showToast: (toast) => set({ toast }),

  clearToast: () => set({ toast: null }),

  updateViewport: (viewport, markDirty = true) =>
    set((state) => {
      const changed =
        Math.round(state.viewport.x) !== Math.round(viewport.x) ||
        Math.round(state.viewport.y) !== Math.round(viewport.y) ||
        Math.abs(state.viewport.zoom - viewport.zoom) > 0.005;
      if (!changed) return {};
      return {
        viewport,
        ...(markDirty
          ? {
              saveStatus:
                state.saveStatus === 'error' && state.autoSaveBlocked
                  ? 'error'
                  : 'unsaved',
              revision: state.revision + 1,
            }
          : {}),
      };
    }),

  saveCurrentWorkflow: (manual = false) => {
    const state = get();
    // Never write authenticated cloud workflows into guest localStorage
    if (state.storageMode === 'cloud') {
      return false;
    }
    // Avoid overwriting corrupted storage silently on automatic saves
    if (!manual && state.autoSaveBlocked) {
      return false;
    }

    set({ saveStatus: 'saving', saveError: null });

    const nextWorkflows = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      true
    );

    const saveResult = saveWorkflowLibrary({
      schemaVersion: WORKFLOW_SCHEMA_VERSION,
      activeWorkflowId: state.activeWorkflowId,
      workflows: nextWorkflows,
    });

    if (!saveResult.ok) {
      set({
        saveStatus: 'error',
        saveError: saveResult.message,
        ...(manual
          ? { toast: { type: 'error', message: saveResult.message } }
          : {}),
      });
      return false;
    }

    const active = nextWorkflows.find((wf) => wf.id === state.activeWorkflowId);
    set({
      workflows: nextWorkflows,
      saveStatus: 'saved',
      saveError: null,
      autoSaveBlocked: false,
      corruptedStorageWarning: manual ? null : state.corruptedStorageWarning,
      lastSavedAt: active?.updatedAt ?? new Date().toISOString(),
      ...(manual
        ? { toast: { type: 'success', message: 'Workflow saved locally.' } }
        : {}),
    });
    return true;
  },

  dismissCorruptedStorageWarning: (resetAndClearBackup = false) => {
    if (resetAndClearBackup) {
      clearCorruptedBackup();
    }
    set({
      corruptedStorageWarning: null,
      autoSaveBlocked: false,
      saveStatus: 'unsaved',
      saveError: null,
      revision: get().revision + 1,
    });
  },

  createNewWorkflow: (name = 'Untitled Workflow') => {
    const state = get();
    const savedList = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      false
    );

    const created = createWorkflowRecord(name, [], [], DEFAULT_VIEWPORT);
    const nextWorkflows = [created, ...savedList];

    set({
      workflows: nextWorkflows,
      activeWorkflowId: created.id,
      projectName: created.name,
      nodes: [],
      edges: [],
      viewport: { ...DEFAULT_VIEWPORT },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'unsaved',
      revision: state.revision + 1,
      toast: { type: 'success', message: `Created "${created.name}".` },
    });

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
    return created;
  },

  createWorkflowFromTemplate: (template) => {
    const state = get();
    const savedList = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      false
    );

    const created = createWorkflowRecord(
      template.name,
      template.nodes,
      template.edges,
      DEFAULT_VIEWPORT
    );
    const nextWorkflows = [created, ...savedList];

    set({
      workflows: nextWorkflows,
      activeWorkflowId: created.id,
      projectName: created.name,
      nodes: created.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: created.edges.map((edge) => ({ ...edge })),
      viewport: { ...DEFAULT_VIEWPORT },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'unsaved',
      revision: state.revision + 1,
      toast: {
        type: 'success',
        message: `Opened "${template.name}" as a new workflow.`,
      },
    });

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
    return created;
  },

  switchWorkflow: (workflowId) => {
    const state = get();
    if (workflowId === state.activeWorkflowId) return;

    const savedList = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      false
    );

    const target = savedList.find((wf) => wf.id === workflowId);
    if (!target) return;

    set({
      workflows: savedList,
      activeWorkflowId: target.id,
      projectName: target.name,
      nodes: target.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: target.edges.map((edge) => ({ ...edge })),
      viewport: { ...target.viewport },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'unsaved',
      revision: state.revision + 1,
    });

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
  },

  renameWorkflow: (workflowId, name) => {
    const trimmed = name.trim() || 'Untitled Workflow';
    set((state) => {
      const nextWorkflows = state.workflows.map((wf) =>
        wf.id === workflowId
          ? { ...wf, name: trimmed, updatedAt: new Date().toISOString() }
          : wf
      );
      return {
        workflows: nextWorkflows,
        ...(workflowId === state.activeWorkflowId
          ? { projectName: trimmed }
          : {}),
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    });
  },

  duplicateWorkflow: (workflowId) => {
    const state = get();
    const synced = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      false
    );
    const source = synced.find((wf) => wf.id === workflowId);
    if (!source) return null;

    const duplicated = duplicateWorkflowRecord(source);
    const nextWorkflows = [duplicated, ...synced];

    set({
      workflows: nextWorkflows,
      activeWorkflowId: duplicated.id,
      projectName: duplicated.name,
      nodes: duplicated.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: duplicated.edges.map((edge) => ({ ...edge })),
      viewport: { ...duplicated.viewport },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'unsaved',
      revision: state.revision + 1,
      toast: { type: 'success', message: `Duplicated as "${duplicated.name}".` },
    });

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
    return duplicated;
  },

  deleteWorkflow: (workflowId) => {
    const state = get();
    const remaining = state.workflows.filter((wf) => wf.id !== workflowId);

    if (remaining.length === 0) {
      const fresh = createWorkflowRecord(
        'Untitled Workflow',
        [],
        [],
        DEFAULT_VIEWPORT
      );
      set({
        workflows: [fresh],
        activeWorkflowId: fresh.id,
        projectName: fresh.name,
        nodes: [],
        edges: [],
        viewport: { ...DEFAULT_VIEWPORT },
        viewportSyncVersion: state.viewportSyncVersion + 1,
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        past: [],
        future: [],
        saveStatus: 'unsaved',
        revision: state.revision + 1,
        toast: { type: 'success', message: 'Workflow deleted.' },
      });
    } else if (workflowId === state.activeWorkflowId) {
      const nextActive = remaining[0];
      set({
        workflows: remaining,
        activeWorkflowId: nextActive.id,
        projectName: nextActive.name,
        nodes: nextActive.nodes.map((node) => ({
          ...node,
          position: { ...node.position },
          data: { ...node.data },
        })),
        edges: nextActive.edges.map((edge) => ({ ...edge })),
        viewport: { ...nextActive.viewport },
        viewportSyncVersion: state.viewportSyncVersion + 1,
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        past: [],
        future: [],
        saveStatus: 'unsaved',
        revision: state.revision + 1,
        toast: { type: 'success', message: 'Workflow deleted.' },
      });
    } else {
      set({
        workflows: remaining,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
        toast: { type: 'success', message: 'Workflow deleted.' },
      });
    }

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
  },

  importWorkflow: (workflow) => {
    const state = get();
    const synced = mergeActiveIntoLibrary(
      state.workflows,
      state.activeWorkflowId,
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      false
    );

    const existingIds = new Set(synced.map((wf) => wf.id));
    const uniqueId = existingIds.has(workflow.id)
      ? createWorkflowId()
      : workflow.id;

    const imported = createWorkflowRecord(
      workflow.name,
      workflow.nodes,
      workflow.edges,
      workflow.viewport,
      {
        id: uniqueId,
        createdAt: workflow.createdAt,
        updatedAt: new Date().toISOString(),
      }
    );

    set({
      workflows: [imported, ...synced],
      activeWorkflowId: imported.id,
      projectName: imported.name,
      nodes: imported.nodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data },
      })),
      edges: imported.edges.map((edge) => ({ ...edge })),
      viewport: { ...imported.viewport },
      viewportSyncVersion: state.viewportSyncVersion + 1,
      selectedNodeId: null,
      selectedEdgeId: null,
      selectedNodeIds: [],
      selectedEdgeIds: [],
      past: [],
      future: [],
      lastTextEdit: null,
      saveStatus: 'unsaved',
      revision: state.revision + 1,
      toast: { type: 'success', message: `Imported "${imported.name}".` },
    });

    if (!state.autoSaveBlocked) {
      get().saveCurrentWorkflow(false);
    }
    return imported;
  },

  getCurrentWorkflowRecord: () => {
    const state = get();
    const existing = state.workflows.find(
      (wf) => wf.id === state.activeWorkflowId
    );
    const now = new Date().toISOString();
    return createWorkflowRecord(
      state.projectName,
      state.nodes,
      state.edges,
      state.viewport,
      {
        id: state.activeWorkflowId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      }
    );
  },

  onNodesChange: (changes) =>
    set((state) => ({
      nodes: changes.applyTo(state.nodes),
    })),

  onEdgesChange: (changes) =>
    set((state) => ({
      edges: changes.applyTo(state.edges),
    })),

  onNodeDragStart: () => {
    const state = get();
    set({
      dragStartSnapshot: cloneSnapshot(state.nodes, state.edges),
      lastTextEdit: null,
    });
  },

  onNodeDragStop: () =>
    set((state) => {
      const startSnapshot = state.dragStartSnapshot;
      if (!startSnapshot) return {};
      if (!haveNodePositionsChanged(startSnapshot.nodes, state.nodes)) {
        return { dragStartSnapshot: null };
      }
      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        startSnapshot.nodes,
        startSnapshot.edges
      );
      return {
        past: nextHistory.past,
        future: nextHistory.future,
        dragStartSnapshot: null,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  isValidConnection: (connection) => {
    const state = get();
    return isValidFlowConnection(
      {
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? null,
        targetHandle: connection.targetHandle ?? null,
      },
      state.nodes,
      state.edges
    );
  },

  onConnect: (connection) =>
    set((state) => {
      const result = createEdgeFromConnection(
        connection,
        state.nodes,
        state.edges,
        'smoothstep'
      );

      if (!result.addedEdge) {
        return {
          statusNotice: result.reason ?? 'Connection is not allowed.',
        };
      }

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      return {
        nodes: state.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node
        ),
        edges: result.edges,
        selectedNodeId: null,
        selectedNodeIds: [],
        selectedEdgeId: result.addedEdge.id,
        selectedEdgeIds: [result.addedEdge.id],
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        statusNotice: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  setSelection: (nodeIds, edgeIds) =>
    set((state) => {
      const sameNodes =
        nodeIds.length === state.selectedNodeIds.length &&
        nodeIds.every((id, index) => id === state.selectedNodeIds[index]);
      const sameEdges =
        edgeIds.length === state.selectedEdgeIds.length &&
        edgeIds.every((id, index) => id === state.selectedEdgeIds[index]);
      if (sameNodes && sameEdges) return {};

      const primaryNodeId =
        nodeIds.length === 1 && edgeIds.length === 0 ? nodeIds[0] : null;
      const primaryEdgeId =
        nodeIds.length === 0 && edgeIds.length === 1 ? edgeIds[0] : null;

      return {
        selectedNodeIds: nodeIds,
        selectedEdgeIds: edgeIds,
        selectedNodeId: primaryNodeId,
        selectedEdgeId: primaryEdgeId,
      };
    }),

  focusElements: (nodeIds = [], edgeIds = []) =>
    set((state) => {
      const nodeSet = new Set(nodeIds);
      const edgeSet = new Set(edgeIds);
      return {
        nodes: state.nodes.map((node) => ({
          ...node,
          selected: nodeSet.has(node.id),
        })),
        edges: state.edges.map((edge) => ({
          ...edge,
          selected: edgeSet.has(edge.id),
        })),
        selectedNodeIds: nodeIds,
        selectedEdgeIds: edgeIds,
        selectedNodeId:
          nodeIds.length === 1 && edgeIds.length === 0 ? nodeIds[0] : null,
        selectedEdgeId:
          nodeIds.length === 0 && edgeIds.length === 1 ? edgeIds[0] : null,
      };
    }),

  addNode: (type, position) => {
    const newNode = createNode(type, position, { selected: true });
    set((state) => {
      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );
      const nextGraph = addNodeToGraph(state.nodes, state.edges, newNode);
      return {
        nodes: nextGraph.nodes,
        edges: nextGraph.edges,
        selectedNodeId: newNode.id,
        selectedNodeIds: [newNode.id],
        selectedEdgeId: null,
        selectedEdgeIds: [],
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        statusNotice: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    });
    return newNode;
  },

  updateNodeData: (nodeId, patch) =>
    set((state) => {
      const { nodes: nextNodes, changed } = updateNodeDataInGraph(
        state.nodes,
        nodeId,
        patch
      );
      if (!changed) return {};

      const isTextOnlyEdit =
        (patch.label !== undefined || patch.description !== undefined) &&
        patch.color === undefined;
      const fieldKey =
        patch.label !== undefined
          ? `node:${nodeId}:label`
          : patch.description !== undefined
            ? `node:${nodeId}:description`
            : `node:${nodeId}:color`;
      const now = Date.now();
      const shouldCoalesce =
        isTextOnlyEdit &&
        state.lastTextEdit !== null &&
        state.lastTextEdit.key === fieldKey &&
        now - state.lastTextEdit.at < TEXT_EDIT_COALESCE_MS;

      if (shouldCoalesce) {
        return {
          nodes: nextNodes,
          lastTextEdit: { key: fieldKey, at: now },
          saveStatus: 'unsaved',
          revision: state.revision + 1,
        };
      }

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      return {
        nodes: nextNodes,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: isTextOnlyEdit ? { key: fieldKey, at: now } : null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  duplicateSelectedNodes: (targetIds) =>
    set((state) => {
      const idsToDuplicate =
        targetIds && targetIds.length > 0 ? targetIds : state.selectedNodeIds;
      if (idsToDuplicate.length === 0) return {};

      const { nodes: nextNodes, edges: nextEdges, duplicatedIds } =
        duplicateNodesInGraph(state.nodes, state.edges, idsToDuplicate);
      if (duplicatedIds.length === 0) return {};

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeIds: duplicatedIds,
        selectedNodeId: duplicatedIds.length === 1 ? duplicatedIds[0] : null,
        selectedEdgeIds: [],
        selectedEdgeId: null,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  deleteNodeById: (nodeId) =>
    set((state) => {
      const { nodes: nextNodes, edges: nextEdges, changed } =
        deleteElementsFromGraph(state.nodes, state.edges, [nodeId], []);
      if (!changed) return {};

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      const remainingNodeIds = state.selectedNodeIds.filter(
        (id) => id !== nodeId
      );
      const validEdgeIds = new Set(nextEdges.map((edge) => edge.id));
      const remainingEdgeIds = state.selectedEdgeIds.filter((id) =>
        validEdgeIds.has(id)
      );

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeIds: remainingNodeIds,
        selectedNodeId:
          remainingNodeIds.length === 1 && remainingEdgeIds.length === 0
            ? remainingNodeIds[0]
            : null,
        selectedEdgeIds: remainingEdgeIds,
        selectedEdgeId:
          remainingNodeIds.length === 0 && remainingEdgeIds.length === 1
            ? remainingEdgeIds[0]
            : null,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  updateEdge: (edgeId, patch) =>
    set((state) => {
      const { edges: nextEdges, changed } = updateEdgeInGraph(
        state.edges,
        edgeId,
        patch
      );
      if (!changed) return {};

      const isTextOnlyEdit =
        patch.label !== undefined &&
        patch.type === undefined &&
        patch.animated === undefined;
      const fieldKey = `edge:${edgeId}:label`;
      const now = Date.now();
      const shouldCoalesce =
        isTextOnlyEdit &&
        state.lastTextEdit !== null &&
        state.lastTextEdit.key === fieldKey &&
        now - state.lastTextEdit.at < TEXT_EDIT_COALESCE_MS;

      if (shouldCoalesce) {
        return {
          edges: nextEdges,
          lastTextEdit: { key: fieldKey, at: now },
          saveStatus: 'unsaved',
          revision: state.revision + 1,
        };
      }

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      return {
        edges: nextEdges,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: isTextOnlyEdit ? { key: fieldKey, at: now } : null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  deleteEdgeById: (edgeId) =>
    set((state) => {
      const { nodes: nextNodes, edges: nextEdges, changed } =
        deleteElementsFromGraph(state.nodes, state.edges, [], [edgeId]);
      if (!changed) return {};

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      const remainingEdgeIds = state.selectedEdgeIds.filter(
        (id) => id !== edgeId
      );

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedEdgeIds: remainingEdgeIds,
        selectedEdgeId:
          state.selectedNodeIds.length === 0 && remainingEdgeIds.length === 1
            ? remainingEdgeIds[0]
            : null,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  deleteSelectedElements: () =>
    set((state) => {
      if (
        state.selectedNodeIds.length === 0 &&
        state.selectedEdgeIds.length === 0
      ) {
        return {};
      }

      const { nodes: nextNodes, edges: nextEdges, changed } =
        deleteElementsFromGraph(
          state.nodes,
          state.edges,
          state.selectedNodeIds,
          state.selectedEdgeIds
        );
      if (!changed) return {};

      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  selectAll: () =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.selected ? node : { ...node, selected: true }
      ),
      edges: state.edges.map((edge) =>
        edge.selected ? edge : { ...edge, selected: true }
      ),
      selectedNodeIds: state.nodes.map((node) => node.id),
      selectedEdgeIds: state.edges.map((edge) => edge.id),
      selectedNodeId:
        state.nodes.length === 1 && state.edges.length === 0
          ? state.nodes[0].id
          : null,
      selectedEdgeId:
        state.nodes.length === 0 && state.edges.length === 1
          ? state.edges[0].id
          : null,
    })),

  clearSelection: () =>
    set((state) => {
      if (
        state.selectedNodeIds.length === 0 &&
        state.selectedEdgeIds.length === 0
      ) {
        return {};
      }
      return {
        nodes: state.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node
        ),
        edges: state.edges.map((edge) =>
          edge.selected ? { ...edge, selected: false } : edge
        ),
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
      };
    }),

  clearCanvas: () =>
    set((state) => {
      if (state.nodes.length === 0 && state.edges.length === 0) return {};
      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );
      return {
        nodes: [],
        edges: [],
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        statusNotice: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  applyAutoLayout: (nodes, edges) =>
    set((state) => {
      const nextHistory = recordHistory(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );
      return {
        nodes,
        edges,
        past: nextHistory.past,
        future: nextHistory.future,
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
        toast: { type: 'success', message: 'Auto-layout applied.' },
      };
    }),

  undo: () =>
    set((state) => {
      const result = applyUndo(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );
      if (!result.changed) return {};
      return {
        nodes: result.nodes,
        edges: result.edges,
        past: result.history.past,
        future: result.history.future,
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),

  redo: () =>
    set((state) => {
      const result = applyRedo(
        { past: state.past, future: state.future },
        state.nodes,
        state.edges
      );
      if (!result.changed) return {};
      return {
        nodes: result.nodes,
        edges: result.edges,
        past: result.history.past,
        future: result.history.future,
        selectedNodeId: null,
        selectedEdgeId: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        lastTextEdit: null,
        saveStatus: 'unsaved',
        revision: state.revision + 1,
      };
    }),
}));
