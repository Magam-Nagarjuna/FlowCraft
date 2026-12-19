import { MousePointerClick, Workflow } from 'lucide-react';

export function EmptyCanvasOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
      aria-live="polite"
    >
      <div className="max-w-sm rounded-2xl border border-dashed border-line-strong bg-surface/90 px-6 py-7 text-center shadow-sm backdrop-blur-sm">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/12 text-brand">
          <Workflow className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-sm font-semibold text-ink">
          Your canvas is empty
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          Drag a shape from the <span className="font-medium text-ink">Node Library</span> onto the grid, or tap the{' '}
          <span className="font-medium text-ink">+</span> button on any node to add it directly.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1 text-[11px] text-ink-subtle">
          <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
          Connect handles to build your workflow
        </div>
      </div>
    </div>
  );
}
