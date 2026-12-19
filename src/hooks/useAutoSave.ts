import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';

const LOCAL_AUTO_SAVE_DEBOUNCE_MS = 900;
const CLOUD_AUTO_SAVE_DEBOUNCE_MS = 1200;

/**
 * Mode-aware debounced autosave hook:
 * - Guest mode ('local'): persists to localStorage (never overwrites corrupted backups).
 * - Cloud mode ('cloud'): persists to Supabase via serialized SaveQueueCoordinator
 *   with optimistic concurrency control and retry backoff.
 * Also warns before closing the tab when unsaved/failed/conflicted changes exist.
 */
export function useAutoSave(): void {
  const storageMode = useFlowStore((state) => state.storageMode);
  const revision = useFlowStore((state) => state.revision);
  const autoSaveBlocked = useFlowStore((state) => state.autoSaveBlocked);
  const saveCurrentWorkflow = useFlowStore(
    (state) => state.saveCurrentWorkflow
  );
  const localSaveStatus = useFlowStore((state) => state.saveStatus);

  const user = useAuthStore((state) => state.user);
  const cloudActiveId = useCloudWorkflowStore(
    (state) => state.activeWorkflowId
  );
  const cloudSyncStatus = useCloudWorkflowStore((state) => state.syncStatus);
  const markCloudUnsaved = useCloudWorkflowStore((state) => state.markUnsaved);
  const saveActiveCloudWorkflow = useCloudWorkflowStore(
    (state) => state.saveActiveWorkflow
  );

  const lastHandledRevisionRef = useRef<number>(revision);
  const lastModeRef = useRef<'local' | 'cloud'>(storageMode);

  // Reset baseline revision whenever switching between Guest and Cloud mode
  useEffect(() => {
    if (lastModeRef.current !== storageMode) {
      lastModeRef.current = storageMode;
      lastHandledRevisionRef.current = revision;
    }
  }, [storageMode, revision]);

  // Warn users before closing/refreshing tab with unsaved or conflicted edits
  useEffect(() => {
    const hasUnsaved =
      storageMode === 'cloud'
        ? cloudSyncStatus === 'unsaved' ||
          cloudSyncStatus === 'saving' ||
          cloudSyncStatus === 'error' ||
          cloudSyncStatus === 'conflict'
        : localSaveStatus === 'unsaved' || localSaveStatus === 'saving';

    if (!hasUnsaved) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [storageMode, cloudSyncStatus, localSaveStatus]);

  useEffect(() => {
    if (revision === lastHandledRevisionRef.current) {
      return;
    }
    lastHandledRevisionRef.current = revision;

    if (storageMode === 'cloud') {
      if (!user?.id || !cloudActiveId) return;
      if (cloudSyncStatus === 'conflict') return;

      markCloudUnsaved();
      const targetRevision = revision;
      const userId = user.id;

      const timer = window.setTimeout(() => {
        const flowState = useFlowStore.getState();
        if (
          flowState.storageMode !== 'cloud' ||
          flowState.activeWorkflowId !== cloudActiveId
        ) {
          return;
        }
        void saveActiveCloudWorkflow(targetRevision, {
          workflowId: cloudActiveId,
          userId,
          name: flowState.projectName,
          description: flowState.projectDescription,
          nodes: flowState.nodes,
          edges: flowState.edges,
          viewport: flowState.viewport,
        });
      }, CLOUD_AUTO_SAVE_DEBOUNCE_MS);

      return () => window.clearTimeout(timer);
    }

    if (autoSaveBlocked) return;

    const timer = window.setTimeout(() => {
      saveCurrentWorkflow(false);
    }, LOCAL_AUTO_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    revision,
    storageMode,
    autoSaveBlocked,
    saveCurrentWorkflow,
    user?.id,
    cloudActiveId,
    cloudSyncStatus,
    markCloudUnsaved,
    saveActiveCloudWorkflow,
  ]);
}
