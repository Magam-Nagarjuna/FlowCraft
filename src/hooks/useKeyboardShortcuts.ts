import { useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return (
    target.isContentEditable || target.closest('[contenteditable="true"]') !== null
  );
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const hasModifier = event.metaKey || event.ctrlKey;
      const store = useFlowStore.getState();

      // Save: Ctrl/Cmd + S (works even while editing an input, blocks browser Save dialog)
      if (hasModifier && key === 's') {
        event.preventDefault();
        if (store.storageMode === 'cloud') {
          const userId = useAuthStore.getState().user?.id;
          const cloudStore = useCloudWorkflowStore.getState();
          if (userId && cloudStore.activeWorkflowId) {
            void cloudStore
              .saveActiveWorkflow(store.revision, {
                workflowId: cloudStore.activeWorkflowId,
                userId,
                name: store.projectName,
                description: store.projectDescription,
                nodes: store.nodes,
                edges: store.edges,
                viewport: store.viewport,
              })
              .then(() => {
                const status = useCloudWorkflowStore.getState().syncStatus;
                if (status === 'saved') {
                  store.showToast({
                    type: 'success',
                    message: 'Saved to cloud.',
                  });
                } else if (status === 'error') {
                  store.showToast({
                    type: 'error',
                    message:
                      useCloudWorkflowStore.getState().syncError ??
                      'Failed to save workflow.',
                  });
                }
              });
          }
          return;
        }
        store.saveCurrentWorkflow(true);
        return;
      }

      // Never intercept editing shortcuts inside inputs, textareas, selects, or editable content
      if (isEditableElement(event.target)) {
        return;
      }

      // Skip when a modal dialog is open so dialog controls own keyboard input
      if (document.querySelector('[role="dialog"]')) {
        return;
      }

      // Undo: Ctrl/Cmd + Z
      if (hasModifier && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        store.undo();
        return;
      }

      // Redo: Ctrl/Cmd + Shift + Z or Ctrl/Cmd + Y
      if (
        (hasModifier && key === 'z' && event.shiftKey) ||
        (hasModifier && key === 'y')
      ) {
        event.preventDefault();
        store.redo();
        return;
      }

      // Duplicate selected nodes: Ctrl/Cmd + D
      if (hasModifier && key === 'd') {
        event.preventDefault();
        store.duplicateSelectedNodes();
        return;
      }

      // Select all canvas elements: Ctrl/Cmd + A
      if (hasModifier && key === 'a') {
        event.preventDefault();
        store.selectAll();
        return;
      }

      // Delete / Backspace: delete selected elements
      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        !hasModifier
      ) {
        if (
          store.selectedNodeIds.length > 0 ||
          store.selectedEdgeIds.length > 0
        ) {
          event.preventDefault();
          store.deleteSelectedElements();
        }
        return;
      }

      // Escape: clear selection
      if (event.key === 'Escape') {
        store.clearSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
