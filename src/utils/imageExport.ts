import type { FlowEdge, FlowNode, ThemeMode } from '@/types/flow';
import type { ExportBackground } from '@/types/workflow';
import { triggerBlobDownload } from '@/utils/download';
import { renderWorkflowSvg } from '@/utils/svgRenderer';
import { slugifyFilename } from '@/utils/workflowSchema';

export interface ImageExportOptions {
  format: 'png' | 'svg';
  background: ExportBackground;
  theme: ThemeMode;
  nodes: FlowNode[];
  edges: FlowEdge[];
  workflowName: string;
}

const MAX_PNG_DIMENSION = 16384;
const MAX_PNG_AREA = 64_000_000;

function computeSafePixelRatio(width: number, height: number): number {
  const maxDim2x = Math.max(width * 2, height * 2);
  const area2x = width * height * 4;
  if (maxDim2x <= MAX_PNG_DIMENSION && area2x <= MAX_PNG_AREA) {
    return 2;
  }
  const maxDim1x = Math.max(width, height);
  const area1x = width * height;
  if (maxDim1x <= MAX_PNG_DIMENSION && area1x <= MAX_PNG_AREA) {
    return 1;
  }
  throw new Error(
    `Diagram (${width}×${height}px) exceeds browser PNG canvas limits. Export as SVG instead for lossless scaling.`
  );
}

function rasterizeSvgToPng(
  svgMarkup: string,
  width: number,
  height: number,
  pixelRatio: number,
  transparent: boolean,
  fallbackBgColor: string | null
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(width * pixelRatio);
        canvas.height = Math.ceil(height * pixelRatio);
        const ctx = canvas.getContext('2d', { alpha: true });

        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas 2D context is unavailable in this browser.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        if (transparent) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        } else if (fallbackBgColor) {
          ctx.fillStyle = fallbackBgColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.scale(pixelRatio, pixelRatio);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to encode diagram as PNG.'));
              return;
            }
            resolve(blob);
          },
          'image/png',
          1.0
        );
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize generated SVG diagram.'));
    };

    img.src = url;
  });
}

/**
 * Exports the entire workflow diagram using FlowCraft's dedicated standalone
 * SVG rendering pipeline. Never mutates the live DOM, theme, or viewport.
 */
export async function exportDiagramImage(
  options: ImageExportOptions
): Promise<string> {
  const { format, background, theme, nodes, edges, workflowName } = options;

  if (nodes.length === 0) {
    throw new Error('Add at least one node before exporting an image.');
  }

  const filename = `${slugifyFilename(workflowName)}.${format}`;
  const rendered = renderWorkflowSvg({
    nodes,
    edges,
    background,
    theme,
    title: workflowName,
    padding: 48,
  });

  if (format === 'svg') {
    const svgBlob = new Blob([rendered.svg], {
      type: 'image/svg+xml;charset=utf-8',
    });
    triggerBlobDownload(svgBlob, filename);
    return filename;
  }

  const pixelRatio = computeSafePixelRatio(rendered.width, rendered.height);
  const bgColor = rendered.isTransparent
    ? null
    : background === 'light'
      ? '#ffffff'
      : background === 'dark'
        ? '#0b0e14'
        : theme === 'dark'
          ? '#0b0e14'
          : '#f4f6fa';

  const pngBlob = await rasterizeSvgToPng(
    rendered.svg,
    rendered.width,
    rendered.height,
    pixelRatio,
    rendered.isTransparent,
    bgColor
  );
  triggerBlobDownload(pngBlob, filename);
  return filename;
}
