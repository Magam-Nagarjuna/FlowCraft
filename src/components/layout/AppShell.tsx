import { useEffect } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { AlertTriangle, Download, RefreshCw, UploadCloud } from 'lucide-react';
import { FlowCanvas } from '@/components/canvas/FlowCanvas';
import { LeftSidebar } from '@/components/layout/LeftSidebar';
import { RightSidebar } from '@/components/layout/RightSidebar';
import { TopBar } from '@/components/layout/TopBar';
import { Button } from '@/components/ui/Button';
import { ToastBanner } from '@/components/ui/ToastBanner';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';
import { downloadTextFile } from '@/utils/download';
import { exportWorkflowToJson, slugifyFilename } from '@/utils/workflowSchema';
import { readCorruptedBackup } from '@/utils/workflowStorage';

export interface AppShellProps {
  isGuestMode?: boolean;
}

export function AppShell({ isGuestMode = false }: AppShellProps) {
  useKeyboardShortcuts();
  useAutoSave();

  const theme = useFlowStore((state) => state.theme);
  const storageMode = useFlowStore((state) => state.storageMode);
  const leftSidebarOpen = useFlowStore((state) => state.leftSidebarOpen);
  const rightSidebarOpen = useFlowStore((state) => state.rightSidebarOpen);
  const setLeftSidebarOpen = useFlowStore((state) => state.setLeftSidebarOpen);
  const setRightSidebarOpen = useFlowStore(
    (state) => state.setRightSidebarOpen
  );
  const corruptedStorageWarning = useFlowStore(
    (state) => state.corruptedStorageWarning
  );
  const dismissCorruptedStorageWarning = useFlowStore(
    (state) => state.dismissCorruptedStorageWarning
  );
  const loadCloudWorkflowIntoCanvas = useFlowStore(
    (state) => state.loadCloudWorkflowIntoCanvas
  );
  const getCurrentWorkflowRecord = useFlowStore(
    (state) => state.getCurrentWorkflowRecord
  );
  const showToast = useFlowStore((state) => state.showToast);

  const user = useAuthStore((state) => state.user);
  const syncStatus = useCloudWorkflowStore((state) => state.syncStatus);
  const syncError = useCloudWorkflowStore((state) => state.syncError);
  const conflictServerWorkflow = useCloudWorkflowStore(
    (state) => state.conflictServerWorkflow
  );
  const setActiveWorkflowMeta = useCloudWorkflowStore(
    (state) => state.setActiveWorkflowMeta
  );
  const saveActiveWorkflow = useCloudWorkflowStore(
    (state) => state.saveActiveWorkflow
  );

  // Sync light/dark class and data-theme attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Collapse sidebars by default on narrow viewports so the canvas stays usable
  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    if (mediaQuery.matches) {
      setLeftSidebarOpen(false);
      setRightSidebarOpen(false);
    }
  }, [setLeftSidebarOpen, setRightSidebarOpen]);

  const handleDownloadBackup = () => {
    const raw = readCorruptedBackup();
    if (!raw) return;
    downloadTextFile(raw, 'flowcraft-corrupted-backup.json', 'application/json');
  };

  const handleExportLocalConflictCopy = () => {
    const record = getCurrentWorkflowRecord();
    const json = exportWorkflowToJson(record);
    downloadTextFile(
      json,
      `${slugifyFilename(record.name)}-local-conflict-backup.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleLoadServerVersion = () => {
    if (!conflictServerWorkflow) return;
    loadCloudWorkflowIntoCanvas(conflictServerWorkflow);
    setActiveWorkflowMeta(conflictServerWorkflow);
    showToast({
      type: 'success',
      message: 'Loaded latest version from cloud.',
    });
  };

  const handleKeepMyVersion = async () => {
    const flowState = useFlowStore.getState();
    if (!user?.id || !flowState.activeWorkflowId) return;
    await saveActiveWorkflow(flowState.revision + 1, {
      workflowId: flowState.activeWorkflowId,
      userId: user.id,
      name: flowState.projectName,
      description: flowState.projectDescription,
      nodes: flowState.nodes,
      edges: flowState.edges,
      viewport: flowState.viewport,
      forceOverwrite: true,
    });
    if (useCloudWorkflowStore.getState().syncStatus === 'saved') {
      showToast({
        type: 'success',
        message: 'Your version was saved to the cloud.',
      });
    }
  };

  return (
    <ReactFlowProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-surface text-ink">
        <TopBar isGuestMode={isGuestMode} />

        {/* Guest localStorage corruption banner */}
        {storageMode === 'local' && corruptedStorageWarning && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/35 bg-amber-500/12 px-4 py-2 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{corruptedStorageWarning}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleDownloadBackup}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Backup Data
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => dismissCorruptedStorageWarning(false)}
              >
                Continue &amp; Save New
              </Button>
            </div>
          </div>
        )}

        {/* Concurrent cloud edit conflict banner */}
        {storageMode === 'cloud' && syncStatus === 'conflict' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-500/12 px-4 py-2 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {syncError ??
                  'This workflow was updated on another device. Choose how to resolve:'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportLocalConflictCopy}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Backup Mine
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLoadServerVersion}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Load Latest
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleKeepMyVersion()}
              >
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                Keep Mine
              </Button>
            </div>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Mobile backdrop when either drawer is open */}
          {(leftSidebarOpen || rightSidebarOpen) && (
            <button
              type="button"
              aria-label="Close open panels"
              onClick={() => {
                setLeftSidebarOpen(false);
                setRightSidebarOpen(false);
              }}
              className="fixed inset-0 top-14 z-20 bg-slate-950/30 backdrop-blur-[1px] lg:hidden"
            />
          )}

          {/* Left sidebar: inline on lg+, slide-over drawer on mobile/tablet */}
          {leftSidebarOpen && (
            <div className="fixed top-14 bottom-0 left-0 z-30 shadow-xl lg:static lg:z-auto lg:shadow-none">
              <LeftSidebar />
            </div>
          )}

          {/* Central canvas */}
          <FlowCanvas />

          {/* Right sidebar: inline on lg+, slide-over drawer on mobile/tablet */}
          {rightSidebarOpen && (
            <div className="fixed top-14 right-0 bottom-0 z-30 shadow-xl lg:static lg:z-auto lg:shadow-none">
              <RightSidebar />
            </div>
          )}
        </div>

        <ToastBanner />
      </div>
    </ReactFlowProvider>
  );
}
