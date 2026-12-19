import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Download,
  FileCode2,
  FileJson,
  Image as ImageIcon,
  Loader2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';
import { useFlowStore } from '@/store/useFlowStore';
import type { ExportBackground } from '@/types/workflow';
import { cn } from '@/utils/cn';
import { downloadTextFile } from '@/utils/download';
import {
  exportWorkflowToJson,
  parseWorkflowJson,
  slugifyFilename,
} from '@/utils/workflowSchema';

const BACKGROUND_OPTIONS: Array<{ value: ExportBackground; label: string }> = [
  { value: 'theme', label: 'Match Theme' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'transparent', label: 'Transparent' },
];

export function ExportMenu() {
  const [open, setOpen] = useState(false);
  const [background, setBackground] = useState<ExportBackground>('theme');
  const [isExporting, setIsExporting] = useState<'png' | 'svg' | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const storageMode = useFlowStore((state) => state.storageMode);
  const createCloudWorkflow = useCloudWorkflowStore(
    (state) => state.createWorkflow
  );
  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const theme = useFlowStore((state) => state.theme);
  const projectName = useFlowStore((state) => state.projectName);
  const getCurrentWorkflowRecord = useFlowStore(
    (state) => state.getCurrentWorkflowRecord
  );
  const importWorkflow = useFlowStore((state) => state.importWorkflow);
  const showToast = useFlowStore((state) => state.showToast);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleExportJson = () => {
    try {
      const record = getCurrentWorkflowRecord();
      const json = exportWorkflowToJson(record);
      const filename = `${slugifyFilename(record.name)}.json`;
      downloadTextFile(json, filename, 'application/json;charset=utf-8');
      showToast({ type: 'success', message: `Exported ${filename}.` });
      setOpen(false);
    } catch (error) {
      showToast({
        type: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to export JSON.',
      });
    }
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      if (file.size > 5 * 1024 * 1024) {
        showToast({
          type: 'error',
          message: 'File is too large. Maximum supported JSON size is 5 MB.',
        });
        return;
      }

      const text = await file.text();
      const result = parseWorkflowJson(text);
      if (!result.ok) {
        showToast({ type: 'error', message: result.error });
        return;
      }

      if (storageMode === 'cloud' && user?.id) {
        const created = await createCloudWorkflow(user.id, {
          name: result.workflow.name,
          nodes: result.workflow.nodes,
          edges: result.workflow.edges,
          viewport: result.workflow.viewport,
        });
        if (!created.ok) {
          showToast({ type: 'error', message: created.error });
          return;
        }
        showToast({
          type: 'success',
          message: `Imported "${created.data.name}" to your cloud account.`,
        });
        setOpen(false);
        navigate(`/editor/${created.data.id}`);
        return;
      }

      importWorkflow(result.workflow);
      setOpen(false);
    } catch {
      showToast({
        type: 'error',
        message: 'Could not read the selected file.',
      });
    }
  };

  const handleExportImage = async (format: 'png' | 'svg') => {
    setIsExporting(format);
    try {
      // Dynamic import splits the standalone SVG/PNG export pipeline into a lazy chunk
      const { exportDiagramImage } = await import('@/utils/imageExport');
      const filename = await exportDiagramImage({
        format,
        background,
        theme,
        nodes,
        edges,
        workflowName: projectName,
      });
      showToast({
        type: 'success',
        message: `Exported ${filename}.`,
      });
      setOpen(false);
    } catch (error) {
      showToast({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : `Failed to export ${format.toUpperCase()}.`,
      });
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div ref={menuRef} className="relative">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        className="hidden"
        aria-hidden="true"
      />

      <Button
        variant="primary"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Export or import workflow"
      >
        {isExporting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">Export</span>
        <ChevronDown
          className="hidden h-3 w-3 opacity-80 sm:inline"
          aria-hidden="true"
        />
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Export and import options"
          className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-line bg-surface-elevated p-2 shadow-xl"
        >
          {/* Image background selector */}
          <div className="mb-2 rounded-xl border border-line bg-surface-muted/70 p-2">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
              Image Background
            </div>
            <div className="grid grid-cols-2 gap-1">
              {BACKGROUND_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setBackground(option.value)}
                  className={cn(
                    'fc-focus-ring rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                    background === option.value
                      ? 'bg-surface-elevated text-ink shadow-xs ring-1 ring-line'
                      : 'text-ink-subtle hover:text-ink'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-0.5">
            <button
              type="button"
              role="menuitem"
              disabled={Boolean(isExporting) || nodes.length === 0}
              onClick={() => handleExportImage('png')}
              className="fc-focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {isExporting === 'png' ? (
                <Loader2 className="h-4 w-4 animate-spin text-brand" />
              ) : (
                <ImageIcon className="h-4 w-4 text-brand" aria-hidden="true" />
              )}
              <div className="flex-1">
                <div>Export PNG (2× Retina)</div>
                <div className="text-[10px] font-normal text-ink-subtle">
                  Full diagram, crisp bitmap
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={Boolean(isExporting) || nodes.length === 0}
              onClick={() => handleExportImage('svg')}
              className="fc-focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {isExporting === 'svg' ? (
                <Loader2 className="h-4 w-4 animate-spin text-brand" />
              ) : (
                <FileCode2 className="h-4 w-4 text-brand" aria-hidden="true" />
              )}
              <div className="flex-1">
                <div>Export SVG</div>
                <div className="text-[10px] font-normal text-ink-subtle">
                  Standalone scalable vector
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={Boolean(isExporting)}
              onClick={handleExportJson}
              className="fc-focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-45 cursor-pointer"
            >
              <FileJson className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <div className="flex-1">
                <div>Export JSON</div>
                <div className="text-[10px] font-normal text-ink-subtle">
                  Versioned FlowCraft backup
                </div>
              </div>
            </button>
          </div>

          <div className="my-1.5 h-px bg-line" aria-hidden="true" />

          <button
            type="button"
            role="menuitem"
            disabled={Boolean(isExporting)}
            onClick={() => fileInputRef.current?.click()}
            className="fc-focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-45 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <div className="flex-1">
              <div>Import JSON...</div>
              <div className="text-[10px] font-normal text-ink-subtle">
                Opens safely as a new workflow
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
