import { useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  ArrowDown,
  ArrowRight,
  Loader2,
  Network,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useFlowStore } from '@/store/useFlowStore';
import type { LayoutDirection } from '@/types/workflow';
import { cn } from '@/utils/cn';

const SPACING_PRESETS = [
  { id: 'compact', label: 'Compact', nodeSpacing: 36, rankSpacing: 60 },
  { id: 'balanced', label: 'Balanced', nodeSpacing: 56, rankSpacing: 84 },
  { id: 'spacious', label: 'Spacious', nodeSpacing: 88, rankSpacing: 116 },
] as const;

export function AutoLayoutMenu() {
  const [open, setOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [spacingId, setSpacingId] =
    useState<(typeof SPACING_PRESETS)[number]['id']>('balanced');

  const menuRef = useRef<HTMLDivElement>(null);
  const { fitView } = useReactFlow();

  const nodes = useFlowStore((state) => state.nodes);
  const edges = useFlowStore((state) => state.edges);
  const applyAutoLayout = useFlowStore((state) => state.applyAutoLayout);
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

  const handleLayout = async (direction: LayoutDirection) => {
    if (nodes.length === 0) return;
    setIsRunning(true);
    try {
      const preset =
        SPACING_PRESETS.find((item) => item.id === spacingId) ??
        SPACING_PRESETS[1];
      // Dynamic import splits @dagrejs/dagre into its own lazy chunk
      const { computeAutoLayout } = await import('@/utils/autoLayout');
      const laidOut = computeAutoLayout(nodes, edges, {
        direction,
        nodeSpacing: preset.nodeSpacing,
        rankSpacing: preset.rankSpacing,
      });
      applyAutoLayout(laidOut.nodes, laidOut.edges);
      setOpen(false);
      window.requestAnimationFrame(() => {
        fitView({ padding: 0.2, duration: 280 });
      });
    } catch (error) {
      showToast({
        type: 'error',
        message:
          error instanceof Error ? error.message : 'Auto-layout failed.',
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div ref={menuRef} className="relative">
      <Button
        variant="icon"
        size="icon"
        disabled={nodes.length === 0 || isRunning}
        active={open}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Automatic layout"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Auto-layout diagram"
      >
        {isRunning ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Network className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Automatic layout options"
          className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-line bg-surface-elevated p-2 shadow-xl"
        >
          <div className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
            Auto-Layout Direction
          </div>

          <div className="space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => handleLayout('TB')}
              className="fc-focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Top to Bottom
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleLayout('LR')}
              className="fc-focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Left to Right
            </button>
          </div>

          <div className="mt-2 border-t border-line pt-2">
            <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
              Node Spacing
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-0.5">
              {SPACING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSpacingId(preset.id)}
                  className={cn(
                    'fc-focus-ring rounded-md py-1 text-[11px] font-medium transition-colors cursor-pointer',
                    spacingId === preset.id
                      ? 'bg-surface-elevated text-ink shadow-xs'
                      : 'text-ink-subtle hover:text-ink'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-2 px-1 text-[10px] leading-snug text-ink-subtle">
            Undoable as a single step with Ctrl/Cmd + Z.
          </p>
        </div>
      )}
    </div>
  );
}
