import { useReactFlow, useViewport } from '@xyflow/react';
import { Map, Maximize2, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useFlowStore } from '@/store/useFlowStore';

export function CanvasControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();
  const showMiniMap = useFlowStore((state) => state.showMiniMap);
  const toggleMiniMap = useFlowStore((state) => state.toggleMiniMap);

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className="flex items-center gap-1 rounded-xl border border-line bg-surface-elevated/95 p-1 shadow-sm backdrop-blur-sm"
      role="toolbar"
      aria-label="Canvas zoom controls"
    >
      <Button
        variant="icon"
        size="icon"
        onClick={() => zoomOut({ duration: 150 })}
        aria-label="Zoom out"
        title="Zoom out"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>

      <button
        type="button"
        onClick={() => fitView({ padding: 0.22, duration: 220 })}
        className="fc-focus-ring min-w-[48px] rounded-md px-1.5 py-1 text-center font-mono text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink cursor-pointer"
        title="Fit canvas to view"
        aria-label={`Zoom level ${zoomPercent}%. Click to fit view.`}
      >
        {zoomPercent}%
      </button>

      <Button
        variant="icon"
        size="icon"
        onClick={() => zoomIn({ duration: 150 })}
        aria-label="Zoom in"
        title="Zoom in"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>

      <div className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />

      <Button
        variant="icon"
        size="icon"
        onClick={() => fitView({ padding: 0.22, duration: 220 })}
        aria-label="Fit view"
        title="Fit view"
      >
        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>

      <Button
        variant="icon"
        size="icon"
        active={showMiniMap}
        onClick={toggleMiniMap}
        aria-label={showMiniMap ? 'Hide minimap' : 'Show minimap'}
        aria-pressed={showMiniMap}
        title={showMiniMap ? 'Hide minimap' : 'Show minimap'}
      >
        <Map className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}
