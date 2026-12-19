import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useReactFlow } from '@xyflow/react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  FolderOpen,
  HardDrive,
  LayoutTemplate,
  Loader2,
  Moon,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Sun,
  Trash2,
  Undo2,
  Workflow,
} from 'lucide-react';
import { AutoLayoutMenu } from '@/components/modals/AutoLayoutMenu';
import { ExportMenu } from '@/components/modals/ExportMenu';
import { TemplatesModal } from '@/components/modals/TemplatesModal';
import { ValidationPopover } from '@/components/modals/ValidationPopover';
import { WorkflowLibraryModal } from '@/components/modals/WorkflowLibraryModal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';
import type { WorkflowTemplate } from '@/types/workflow';
import { cn } from '@/utils/cn';

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not saved yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return `Last saved ${date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}`;
}

interface TopBarProps {
  isGuestMode?: boolean;
}

export function TopBar({ isGuestMode = false }: TopBarProps) {
  const navigate = useNavigate();
  const { fitView } = useReactFlow();

  const user = useAuthStore((state) => state.user);
  const storageMode = useFlowStore((state) => state.storageMode);
  const isCloudMode = storageMode === 'cloud' && !isGuestMode;

  const projectName = useFlowStore((state) => state.projectName);
  const setProjectName = useFlowStore((state) => state.setProjectName);
  const localSaveStatus = useFlowStore((state) => state.saveStatus);
  const localSaveError = useFlowStore((state) => state.saveError);
  const localLastSavedAt = useFlowStore((state) => state.lastSavedAt);
  const saveCurrentWorkflow = useFlowStore(
    (state) => state.saveCurrentWorkflow
  );
  const showToast = useFlowStore((state) => state.showToast);

  const cloudSyncStatus = useCloudWorkflowStore((state) => state.syncStatus);
  const cloudSyncError = useCloudWorkflowStore((state) => state.syncError);
  const cloudLastSyncedAt = useCloudWorkflowStore(
    (state) => state.lastSyncedAt
  );
  const cloudActiveId = useCloudWorkflowStore(
    (state) => state.activeWorkflowId
  );
  const saveActiveCloudWorkflow = useCloudWorkflowStore(
    (state) => state.saveActiveWorkflow
  );
  const createCloudWorkflow = useCloudWorkflowStore(
    (state) => state.createWorkflow
  );

  const theme = useFlowStore((state) => state.theme);
  const toggleTheme = useFlowStore((state) => state.toggleTheme);
  const leftSidebarOpen = useFlowStore((state) => state.leftSidebarOpen);
  const rightSidebarOpen = useFlowStore((state) => state.rightSidebarOpen);
  const toggleLeftSidebar = useFlowStore((state) => state.toggleLeftSidebar);
  const toggleRightSidebar = useFlowStore((state) => state.toggleRightSidebar);

  const nodeCount = useFlowStore((state) => state.nodes.length);
  const edgeCount = useFlowStore((state) => state.edges.length);
  const pastCount = useFlowStore((state) => state.past.length);
  const futureCount = useFlowStore((state) => state.future.length);
  const undo = useFlowStore((state) => state.undo);
  const redo = useFlowStore((state) => state.redo);
  const clearCanvas = useFlowStore((state) => state.clearCanvas);

  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);
  const [isClearOpen, setIsClearOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingName) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditingName]);

  const commitName = () => {
    setProjectName(draftName);
    setIsEditingName(false);
  };

  const handleManualSave = async () => {
    if (!isCloudMode) {
      saveCurrentWorkflow(true);
      return;
    }
    if (!user?.id || !cloudActiveId) return;
    const flowState = useFlowStore.getState();
    await saveActiveCloudWorkflow(flowState.revision, {
      workflowId: cloudActiveId,
      userId: user.id,
      name: flowState.projectName,
      description: flowState.projectDescription,
      nodes: flowState.nodes,
      edges: flowState.edges,
      viewport: flowState.viewport,
    });
    const nextStatus = useCloudWorkflowStore.getState().syncStatus;
    if (nextStatus === 'saved') {
      showToast({ type: 'success', message: 'Workflow saved to cloud.' });
    } else if (nextStatus === 'error') {
      showToast({
        type: 'error',
        message:
          useCloudWorkflowStore.getState().syncError ??
          'Failed to save workflow.',
      });
    }
  };

  const handleCloudTemplate = async (template: WorkflowTemplate) => {
    if (!user?.id) return;
    const result = await createCloudWorkflow(user.id, {
      name: template.name,
      description: template.description,
      nodes: template.nodes,
      edges: template.edges,
    });
    if (!result.ok) {
      showToast({ type: 'error', message: result.error });
      return;
    }
    navigate(`/editor/${result.data.id}`);
  };

  const isCanvasEmpty = nodeCount === 0 && edgeCount === 0;
  const effectiveStatus = isCloudMode
    ? cloudSyncStatus === 'idle'
      ? 'saved'
      : cloudSyncStatus
    : localSaveStatus;
  const effectiveError = isCloudMode ? cloudSyncError : localSaveError;
  const effectiveLastSaved = isCloudMode ? cloudLastSyncedAt : localLastSavedAt;

  const savedTooltip =
    effectiveStatus === 'error' || effectiveStatus === 'conflict'
      ? effectiveError ?? 'Sync issue'
      : formatSavedTime(effectiveLastSaved);

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-2.5 sm:px-4">
        {/* Left: Sidebar toggle, Brand, Mode pill, Workflows, Editable project name, Save status */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Button
            variant="icon"
            size="icon"
            active={leftSidebarOpen}
            onClick={toggleLeftSidebar}
            aria-label="Toggle node library sidebar"
            aria-expanded={leftSidebarOpen}
            title="Toggle node library"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </Button>

          <Link
            to={isGuestMode ? '/' : '/dashboard'}
            className="fc-focus-ring flex items-center gap-2 rounded-lg"
            title={isGuestMode ? 'Back to FlowCraft home' : 'Back to dashboard'}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white shadow-xs">
              <Workflow className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="hidden text-sm font-bold tracking-tight text-ink xl:inline">
              FlowCraft
            </span>
          </Link>

          <span
            className={cn(
              'hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold md:inline-flex',
              isCloudMode
                ? 'border-indigo-500/25 bg-indigo-500/10 text-brand'
                : 'border-line bg-surface-muted text-ink-subtle'
            )}
            title={
              isCloudMode
                ? 'Synced with your Supabase cloud account'
                : 'Guest Mode saves locally in your browser'
            }
          >
            {isCloudMode ? (
              <Cloud className="h-3 w-3" aria-hidden="true" />
            ) : (
              <HardDrive className="h-3 w-3" aria-hidden="true" />
            )}
            {isCloudMode ? 'Cloud' : 'Local'}
          </span>

          {!isCloudMode && (
            <Button
              variant="icon"
              size="icon"
              onClick={() => setIsLibraryOpen(true)}
              aria-label="Open local workflow library"
              title="Local workflow library"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}

          <span
            className="hidden h-5 w-px bg-line sm:inline-block"
            aria-hidden="true"
          />

          {isEditingName ? (
            <div className="flex items-center gap-1">
              <input
                ref={inputRef}
                type="text"
                maxLength={120}
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                onBlur={commitName}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitName();
                  if (event.key === 'Escape') {
                    setDraftName(projectName);
                    setIsEditingName(false);
                  }
                }}
                aria-label="Project name"
                className="fc-focus-ring h-8 w-36 rounded-lg border border-brand bg-surface-elevated px-2.5 text-sm font-medium text-ink sm:w-52"
              />
              <Button
                variant="icon"
                size="icon"
                onMouseDown={(event) => event.preventDefault()}
                onClick={commitName}
                aria-label="Confirm project name"
                title="Confirm project name"
              >
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(projectName);
                setIsEditingName(true);
              }}
              className="fc-focus-ring max-w-[120px] truncate rounded-lg px-2 py-1 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-muted sm:max-w-[200px] lg:max-w-[240px] cursor-pointer"
              title="Click to rename workflow"
            >
              {projectName}
            </button>
          )}

          {/* Live save/sync status pill */}
          <span
            title={savedTooltip}
            className={cn(
              'hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium lg:inline-flex',
              effectiveStatus === 'saved' &&
                'border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-400',
              effectiveStatus === 'saving' &&
                'border-line bg-surface-muted text-ink-muted',
              effectiveStatus === 'unsaved' &&
                'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
              effectiveStatus === 'conflict' &&
                'border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200',
              effectiveStatus === 'error' &&
                'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400'
            )}
          >
            {effectiveStatus === 'saved' && (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            )}
            {effectiveStatus === 'saving' && (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            )}
            {effectiveStatus === 'conflict' && (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            )}
            {effectiveStatus === 'error' && (
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
            )}
            <span>
              {effectiveStatus === 'saved'
                ? 'Saved'
                : effectiveStatus === 'saving'
                  ? 'Saving...'
                  : effectiveStatus === 'conflict'
                    ? 'Conflict'
                    : effectiveStatus === 'error'
                      ? 'Save Failed'
                      : 'Unsaved'}
            </span>
          </span>
        </div>

        {/* Right: History, Tools, Validation, Save, Export, Theme, Inspector */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div
            className="hidden items-center gap-0.5 rounded-lg border border-line bg-surface-muted p-0.5 sm:flex"
            role="group"
            aria-label="History controls"
          >
            <Button
              variant="icon"
              size="icon"
              disabled={pastCount === 0}
              onClick={undo}
              className="h-7 w-7 rounded-md"
              aria-label="Undo"
              title={
                pastCount > 0
                  ? `Undo (Ctrl/Cmd+Z) · ${pastCount} available`
                  : 'Undo (Ctrl/Cmd+Z)'
              }
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              variant="icon"
              size="icon"
              disabled={futureCount === 0}
              onClick={redo}
              className="h-7 w-7 rounded-md"
              aria-label="Redo"
              title={
                futureCount > 0
                  ? `Redo (Ctrl/Cmd+Shift+Z) · ${futureCount} available`
                  : 'Redo (Ctrl/Cmd+Shift+Z)'
              }
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          <Button
            variant="icon"
            size="icon"
            onClick={() => setIsTemplatesOpen(true)}
            aria-label="Open workflow templates"
            title="Workflow templates"
          >
            <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
          </Button>

          <AutoLayoutMenu />

          <ValidationPopover />

          <Button
            variant="icon"
            size="icon"
            disabled={isCanvasEmpty}
            onClick={() => setIsClearOpen(true)}
            aria-label="Clear canvas"
            title="Clear canvas"
            className="hidden md:inline-flex hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>

          <span
            className="mx-0.5 hidden h-5 w-px bg-line md:inline-block"
            aria-hidden="true"
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleManualSave()}
            disabled={effectiveStatus === 'saving'}
            className="hidden md:inline-flex"
            title={`Save ${isCloudMode ? 'to cloud' : 'locally'} (Ctrl/Cmd+S) · ${savedTooltip}`}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save
          </Button>

          <ExportMenu />

          <span
            className="mx-0.5 hidden h-5 w-px bg-line sm:inline-block"
            aria-hidden="true"
          />

          <Button
            variant="icon"
            size="icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>

          <Button
            variant="icon"
            size="icon"
            active={rightSidebarOpen}
            onClick={toggleRightSidebar}
            aria-label="Toggle properties inspector"
            aria-expanded={rightSidebarOpen}
            title="Toggle properties inspector"
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <ConfirmDialog
        open={isClearOpen}
        title="Clear entire canvas?"
        description={`This removes all ${nodeCount} node${nodeCount === 1 ? '' : 's'} and ${edgeCount} connection${edgeCount === 1 ? '' : 's'}. You can undo this action with Ctrl/Cmd + Z.`}
        confirmLabel="Clear Canvas"
        onCancel={() => setIsClearOpen(false)}
        onConfirm={() => {
          clearCanvas();
          setIsClearOpen(false);
        }}
      />

      {!isCloudMode && (
        <WorkflowLibraryModal
          open={isLibraryOpen}
          onClose={() => setIsLibraryOpen(false)}
          onOpenTemplates={() => setIsTemplatesOpen(true)}
        />
      )}

      <TemplatesModal
        open={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        onSelectTemplate={isCloudMode ? handleCloudTemplate : undefined}
        onApplied={
          !isCloudMode
            ? () => {
                window.requestAnimationFrame(() => {
                  fitView({ padding: 0.2, duration: 240 });
                });
              }
            : undefined
        }
      />
    </>
  );
}
