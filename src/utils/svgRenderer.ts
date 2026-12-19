import {
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  Position,
} from '@xyflow/system';
import type { AccentColor, FlowEdge, FlowNode, ThemeMode } from '../types/flow.ts';
import type { ExportBackground } from '../types/workflow.ts';

export interface RenderSvgOptions {
  nodes: FlowNode[];
  edges: FlowEdge[];
  background: ExportBackground;
  theme: ThemeMode;
  padding?: number;
  title?: string;
}

export interface RenderSvgResult {
  svg: string;
  width: number;
  height: number;
  resolvedTheme: ThemeMode;
  isTransparent: boolean;
}

interface AccentHexSet {
  solid: string;
  border: string;
  softBg: string;
  text: string;
  noteBg: string;
  noteBorder: string;
}

interface ExportPalette {
  canvasBg: string | null;
  nodeBg: string;
  nodeSurfaceMuted: string;
  nodeBorder: string;
  titleText: string;
  descText: string;
  metaText: string;
  edgeStroke: string;
  edgeLabelBg: string;
  edgeLabelBorder: string;
  edgeLabelText: string;
  accents: Record<AccentColor, AccentHexSet>;
}

const FONT_STACK =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_STACK =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const LIGHT_PALETTE: ExportPalette = {
  canvasBg: '#ffffff',
  nodeBg: '#ffffff',
  nodeSurfaceMuted: '#f1f5f9',
  nodeBorder: '#cbd5e1',
  titleText: '#0f172a',
  descText: '#475569',
  metaText: '#64748b',
  edgeStroke: '#475569',
  edgeLabelBg: '#ffffff',
  edgeLabelBorder: '#cbd5e1',
  edgeLabelText: '#0f172a',
  accents: {
    emerald: {
      solid: '#10b981',
      border: '#10b981',
      softBg: '#dcfce7',
      text: '#047857',
      noteBg: '#ecfdf5',
      noteBorder: '#34d399',
    },
    rose: {
      solid: '#f43f5e',
      border: '#f43f5e',
      softBg: '#ffe4e6',
      text: '#be123c',
      noteBg: '#fff1f2',
      noteBorder: '#fb7185',
    },
    indigo: {
      solid: '#4f46e5',
      border: '#6366f1',
      softBg: '#e0e7ff',
      text: '#4338ca',
      noteBg: '#eef2ff',
      noteBorder: '#818cf8',
    },
    amber: {
      solid: '#f59e0b',
      border: '#d97706',
      softBg: '#fef3c7',
      text: '#b45309',
      noteBg: '#fffbeb',
      noteBorder: '#f59e0b',
    },
    sky: {
      solid: '#0ea5e9',
      border: '#0284c7',
      softBg: '#e0f2fe',
      text: '#0369a1',
      noteBg: '#f0f9ff',
      noteBorder: '#38bdf8',
    },
    violet: {
      solid: '#8b5cf6',
      border: '#7c3aed',
      softBg: '#ede9fe',
      text: '#6d28d9',
      noteBg: '#f5f3ff',
      noteBorder: '#a78bfa',
    },
    slate: {
      solid: '#64748b',
      border: '#64748b',
      softBg: '#e2e8f0',
      text: '#334155',
      noteBg: '#fef9c3',
      noteBorder: '#94a3b8',
    },
  },
};

const DARK_PALETTE: ExportPalette = {
  canvasBg: '#0b0e14',
  nodeBg: '#151a24',
  nodeSurfaceMuted: '#1e2534',
  nodeBorder: '#334155',
  titleText: '#f8fafc',
  descText: '#cbd5e1',
  metaText: '#94a3b8',
  edgeStroke: '#94a3b8',
  edgeLabelBg: '#1e293b',
  edgeLabelBorder: '#475569',
  edgeLabelText: '#f8fafc',
  accents: {
    emerald: {
      solid: '#10b981',
      border: '#34d399',
      softBg: '#064e3b',
      text: '#6ee7b7',
      noteBg: '#06372b',
      noteBorder: '#10b981',
    },
    rose: {
      solid: '#f43f5e',
      border: '#fb7185',
      softBg: '#4c0519',
      text: '#fda4af',
      noteBg: '#3b0716',
      noteBorder: '#f43f5e',
    },
    indigo: {
      solid: '#6366f1',
      border: '#818cf8',
      softBg: '#1e1b4b',
      text: '#a5b4fc',
      noteBg: '#191a38',
      noteBorder: '#6366f1',
    },
    amber: {
      solid: '#f59e0b',
      border: '#fbbf24',
      softBg: '#451a03',
      text: '#fcd34d',
      noteBg: '#341a06',
      noteBorder: '#f59e0b',
    },
    sky: {
      solid: '#0ea5e9',
      border: '#38bdf8',
      softBg: '#082f49',
      text: '#7dd3fc',
      noteBg: '#0b2538',
      noteBorder: '#0ea5e9',
    },
    violet: {
      solid: '#8b5cf6',
      border: '#a78bfa',
      softBg: '#2e1065',
      text: '#c4b5fd',
      noteBg: '#241046',
      noteBorder: '#8b5cf6',
    },
    slate: {
      solid: '#64748b',
      border: '#94a3b8',
      softBg: '#1e293b',
      text: '#cbd5e1',
      noteBg: '#1e2534',
      noteBorder: '#64748b',
    },
  },
};

function resolvePalette(
  background: ExportBackground,
  theme: ThemeMode
): { palette: ExportPalette; resolvedTheme: ThemeMode; isTransparent: boolean } {
  if (background === 'light') {
    return {
      palette: { ...LIGHT_PALETTE, canvasBg: '#ffffff' },
      resolvedTheme: 'light',
      isTransparent: false,
    };
  }
  if (background === 'dark') {
    return {
      palette: { ...DARK_PALETTE, canvasBg: '#0b0e14' },
      resolvedTheme: 'dark',
      isTransparent: false,
    };
  }
  if (background === 'transparent') {
    const base = theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    return {
      palette: { ...base, canvasBg: null },
      resolvedTheme: theme,
      isTransparent: true,
    };
  }
  // 'theme' matches active editor theme exactly
  const base =
    theme === 'dark'
      ? { ...DARK_PALETTE, canvasBg: '#0b0e14' }
      : { ...LIGHT_PALETTE, canvasBg: '#f4f6fa' };
  return {
    palette: base,
    resolvedTheme: theme,
    isTransparent: false,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Estimates rendered pixel width of text conservatively so text never clips or truncates.
 */
function estimateTextWidth(
  text: string,
  fontSize: number,
  bold = false,
  mono = false
): number {
  let width = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (mono) {
      width += fontSize * 0.62;
    } else if (ch === 'i' || ch === 'l' || ch === 'I' || ch === '!' || ch === '.' || ch === ',' || ch === ':' || ch === ';') {
      width += fontSize * 0.34;
    } else if (ch === ' ') {
      width += fontSize * 0.32;
    } else if (ch === 'm' || ch === 'M' || ch === 'w' || ch === 'W') {
      width += fontSize * 0.88;
    } else if (ch >= 'A' && ch <= 'Z') {
      width += fontSize * 0.68;
    } else {
      width += fontSize * (bold ? 0.59 : 0.54);
    }
  }
  return width;
}

/**
 * Wraps text into lines without ellipsis truncation.
 */
function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = false,
  mono = false
): string[] {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (
        current &&
        estimateTextWidth(candidate, fontSize, bold, mono) > maxWidth
      ) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

interface ComputedNodeBox {
  node: FlowNode;
  x: number;
  y: number;
  width: number;
  height: number;
  labelLines: string[];
  descLines: string[];
  labelFontSize: number;
  descFontSize: number;
  descIsMono: boolean;
}

const BASE_DIMENSIONS = {
  start: { width: 196, height: 60 },
  end: { width: 196, height: 60 },
  process: { width: 216, height: 80 },
  decision: { width: 172, height: 112 },
  io: { width: 212, height: 72 },
  database: { width: 200, height: 82 },
  note: { width: 224, height: 92 },
};

function computeNodeBox(node: FlowNode): ComputedNodeBox {
  const type = node.data.nodeType;
  const label = node.data.label || 'Untitled';
  const description = node.data.description?.trim() ?? '';
  const descIsMono = type === 'io';

  if (type === 'start' || type === 'end') {
    const labelFontSize = 13;
    const descFontSize = 11;
    const labelWidth = estimateTextWidth(label, labelFontSize, true);
    const descWidth = description
      ? estimateTextWidth(description, descFontSize, false)
      : 0;
    const contentWidth = Math.max(labelWidth, descWidth);
    const width = Math.max(BASE_DIMENSIONS[type].width, Math.ceil(contentWidth + 76));
    const maxTextW = Math.max(120, width - 70);
    const labelLines = wrapText(label, maxTextW, labelFontSize, true);
    const descLines = description
      ? wrapText(description, maxTextW, descFontSize, false)
      : [];
    const textHeight = labelLines.length * 17 + descLines.length * 15;
    const height = Math.max(BASE_DIMENSIONS[type].height, textHeight + 24);
    const base = BASE_DIMENSIONS[type];
    return {
      node,
      x: node.position.x - (width - base.width) / 2,
      y: node.position.y - (height - base.height) / 2,
      width,
      height,
      labelLines,
      descLines,
      labelFontSize,
      descFontSize,
      descIsMono: false,
    };
  }

  if (type === 'decision') {
    const labelFontSize = 12.5;
    const base = BASE_DIMENSIONS.decision;
    const singleLabelW = estimateTextWidth(label, labelFontSize, true);
    // Keep diamond inscribed rectangle comfortably wide so text never clips
    const targetTextWidth = Math.max(104, Math.min(200, singleLabelW + 14));
    const labelLines = wrapText(label, targetTextWidth, labelFontSize, true);
    const longestLineW = labelLines.reduce(
      (max, line) => Math.max(max, estimateTextWidth(line, labelFontSize, true)),
      80
    );
    const width = Math.max(base.width, Math.ceil(longestLineW * 1.68 + 20));
    const innerH = 18 + labelLines.length * 16;
    const height = Math.max(base.height, Math.ceil(innerH * 1.78));
    return {
      node,
      x: node.position.x - (width - base.width) / 2,
      y: node.position.y - (height - base.height) / 2,
      width,
      height,
      labelLines,
      descLines: [],
      labelFontSize,
      descFontSize: 10,
      descIsMono: false,
    };
  }

  if (type === 'io') {
    const labelFontSize = 13;
    const descFontSize = 10.5;
    const base = BASE_DIMENSIONS.io;
    const labelW = estimateTextWidth(label, labelFontSize, true);
    const descW = description
      ? estimateTextWidth(description, descFontSize, false, true)
      : 0;
    const neededTextW = Math.max(labelW, descW, 132);
    const width = Math.max(base.width, Math.ceil(neededTextW + 58));
    const maxTextW = Math.max(132, width - 54);
    const labelLines = wrapText(label, maxTextW, labelFontSize, true);
    const descLines = description
      ? wrapText(description, maxTextW, descFontSize, false, true)
      : [];
    const textHeight = 16 + labelLines.length * 17 + descLines.length * 15;
    const height = Math.max(base.height, textHeight + 22);
    return {
      node,
      x: node.position.x - (width - base.width) / 2,
      y: node.position.y - (height - base.height) / 2,
      width,
      height,
      labelLines,
      descLines,
      labelFontSize,
      descFontSize,
      descIsMono,
    };
  }

  if (type === 'database') {
    const labelFontSize = 13;
    const descFontSize = 11;
    const base = BASE_DIMENSIONS.database;
    const labelW = estimateTextWidth(label, labelFontSize, true);
    const descW = description
      ? estimateTextWidth(description, descFontSize, false)
      : 0;
    const width = Math.max(base.width, Math.ceil(Math.max(labelW, descW) + 74));
    const maxTextW = Math.max(118, width - 68);
    const labelLines = wrapText(label, maxTextW, labelFontSize, true);
    const descLines = description
      ? wrapText(description, maxTextW, descFontSize, false)
      : [];
    const textHeight = labelLines.length * 17 + descLines.length * 15;
    const height = Math.max(base.height, textHeight + 48);
    return {
      node,
      x: node.position.x - (width - base.width) / 2,
      y: node.position.y - (height - base.height) / 2,
      width,
      height,
      labelLines,
      descLines,
      labelFontSize,
      descFontSize,
      descIsMono: false,
    };
  }

  if (type === 'note') {
    const labelFontSize = 11;
    const descFontSize = 12;
    const base = BASE_DIMENSIONS.note;
    const width = Math.max(base.width, Math.ceil(estimateTextWidth(label, labelFontSize, true) + 56));
    const maxTextW = width - 28;
    const labelLines = wrapText(label, maxTextW, labelFontSize, true);
    const descLines = description
      ? wrapText(description, maxTextW, descFontSize, false)
      : ['Add contextual notes for your team.'];
    const textHeight = labelLines.length * 15 + descLines.length * 17;
    const height = Math.max(base.height, textHeight + 34);
    return {
      node,
      x: node.position.x,
      y: node.position.y,
      width,
      height,
      labelLines,
      descLines,
      labelFontSize,
      descFontSize,
      descIsMono: false,
    };
  }

  // Process node
  const labelFontSize = 13;
  const descFontSize = 11;
  const base = BASE_DIMENSIONS.process;
  const labelW = estimateTextWidth(label, labelFontSize, true);
  const descW = description
    ? estimateTextWidth(description, descFontSize, false)
    : 0;
  const width = Math.max(base.width, Math.min(310, Math.ceil(Math.max(labelW, descW) + 36)));
  const maxTextW = width - 30;
  const labelLines = wrapText(label, maxTextW, labelFontSize, true);
  const descLines = description
    ? wrapText(description, maxTextW, descFontSize, false)
    : [];
  const textHeight = 22 + labelLines.length * 17 + descLines.length * 15;
  const height = Math.max(base.height, textHeight + 28);
  return {
    node,
    x: node.position.x - (width - base.width) / 2,
    y: node.position.y - (height - base.height) / 2,
    width,
    height,
    labelLines,
    descLines,
    labelFontSize,
    descFontSize,
    descIsMono: false,
  };
}

function parseHandlePosition(handle: string | null | undefined): Position | null {
  switch (handle) {
    case 'top':
      return Position.Top;
    case 'bottom':
      return Position.Bottom;
    case 'left':
      return Position.Left;
    case 'right':
      return Position.Right;
    default:
      return null;
  }
}

function inferHandlePair(
  source: ComputedNodeBox,
  target: ComputedNodeBox
): { sourcePos: Position; targetPos: Position } {
  const scx = source.x + source.width / 2;
  const scy = source.y + source.height / 2;
  const tcx = target.x + target.width / 2;
  const tcy = target.y + target.height / 2;
  const dx = tcx - scx;
  const dy = tcy - scy;

  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy >= 0
      ? { sourcePos: Position.Bottom, targetPos: Position.Top }
      : { sourcePos: Position.Top, targetPos: Position.Bottom };
  }
  return dx >= 0
    ? { sourcePos: Position.Right, targetPos: Position.Left }
    : { sourcePos: Position.Left, targetPos: Position.Right };
}

function getAnchorPoint(
  box: ComputedNodeBox,
  position: Position
): { x: number; y: number } {
  switch (position) {
    case Position.Top:
      return { x: box.x + box.width / 2, y: box.y };
    case Position.Bottom:
      return { x: box.x + box.width / 2, y: box.y + box.height };
    case Position.Left:
      return { x: box.x, y: box.y + box.height / 2 };
    case Position.Right:
      return { x: box.x + box.width, y: box.y + box.height / 2 };
  }
}

function computeEdgeGeometry(
  edge: FlowEdge,
  source: ComputedNodeBox,
  target: ComputedNodeBox
): { path: string; labelX: number; labelY: number } {
  const inferred = inferHandlePair(source, target);
  const sourcePos = parseHandlePosition(edge.sourceHandle) ?? inferred.sourcePos;
  const targetPos = parseHandlePosition(edge.targetHandle) ?? inferred.targetPos;

  const s = getAnchorPoint(source, sourcePos);
  const t = getAnchorPoint(target, targetPos);

  const edgeType = edge.type ?? 'smoothstep';
  if (edgeType === 'straight') {
    const [path, labelX, labelY] = getStraightPath({
      sourceX: s.x,
      sourceY: s.y,
      targetX: t.x,
      targetY: t.y,
    });
    return { path, labelX, labelY };
  }

  if (edgeType === 'default') {
    const [path, labelX, labelY] = getBezierPath({
      sourceX: s.x,
      sourceY: s.y,
      sourcePosition: sourcePos,
      targetX: t.x,
      targetY: t.y,
      targetPosition: targetPos,
    });
    return { path, labelX, labelY };
  }

  // Avoid ugly S-kinks when smooth-step endpoints are nearly aligned
  const isVerticalPair =
    (sourcePos === Position.Bottom && targetPos === Position.Top && t.y >= s.y) ||
    (sourcePos === Position.Top && targetPos === Position.Bottom && t.y <= s.y);
  const isHorizontalPair =
    (sourcePos === Position.Right && targetPos === Position.Left && t.x >= s.x) ||
    (sourcePos === Position.Left && targetPos === Position.Right && t.x <= s.x);

  if (
    (isVerticalPair && Math.abs(t.x - s.x) <= 12) ||
    (isHorizontalPair && Math.abs(t.y - s.y) <= 12)
  ) {
    const [path, labelX, labelY] = getStraightPath({
      sourceX: s.x,
      sourceY: s.y,
      targetX: t.x,
      targetY: t.y,
    });
    return { path, labelX, labelY };
  }

  const gap = Math.max(
    Math.abs(t.x - s.x),
    Math.abs(t.y - s.y)
  );
  const adaptiveOffset = Math.min(20, Math.max(8, gap / 6));

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: s.x,
    sourceY: s.y,
    sourcePosition: sourcePos,
    targetX: t.x,
    targetY: t.y,
    targetPosition: targetPos,
    borderRadius: 10,
    offset: adaptiveOffset,
  });
  return { path, labelX, labelY };
}

function renderNodeSvg(box: ComputedNodeBox, palette: ExportPalette): string {
  const { node, x, y, width, height, labelLines, descLines, labelFontSize, descFontSize, descIsMono } = box;
  const type = node.data.nodeType;
  const accent = palette.accents[node.data.color] ?? palette.accents.indigo;
  const safeId = escapeXml(node.id);

  const renderLines = (
    lines: string[],
    startX: number,
    startY: number,
    lineHeight: number,
    fontSize: number,
    fill: string,
    weight: number,
    anchor: 'start' | 'middle' = 'start',
    mono = false
  ) =>
    lines
      .map(
        (line, index) =>
          `<text x="${startX.toFixed(1)}" y="${(startY + index * lineHeight).toFixed(1)}" text-anchor="${anchor}" dominant-baseline="central" fill="${fill}" font-family="${mono ? MONO_STACK : FONT_STACK}" font-size="${fontSize}" font-weight="${weight}">${escapeXml(line)}</text>`
      )
      .join('');

  if (type === 'start' || type === 'end') {
    const rx = height / 2;
    const strokeWidth = type === 'end' ? 2.2 : 1.75;
    const iconCx = x + 28;
    const iconCy = y + height / 2;
    const totalTextH = labelLines.length * 17 + descLines.length * 15;
    const textStartY = y + (height - totalTextH) / 2 + 8.5;
    const textX = x + 52;

    const iconMarkup =
      type === 'start'
        ? `<polygon points="${(iconCx - 4).toFixed(1)},${(iconCy - 6).toFixed(1)} ${(iconCx + 6).toFixed(1)},${iconCy.toFixed(1)} ${(iconCx - 4).toFixed(1)},${(iconCy + 6).toFixed(1)}" fill="${accent.text}" />`
        : `<g stroke="${accent.text}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><line x1="${(iconCx - 5).toFixed(1)}" y1="${(iconCy + 6.5).toFixed(1)}" x2="${(iconCx - 5).toFixed(1)}" y2="${(iconCy - 6).toFixed(1)}" /><path d="M ${(iconCx - 5).toFixed(1)} ${(iconCy - 5.5).toFixed(1)} H ${(iconCx + 5).toFixed(1)} L ${(iconCx + 2.5).toFixed(1)} ${(iconCy - 1.5).toFixed(1)} L ${(iconCx + 5).toFixed(1)} ${(iconCy + 2.5).toFixed(1)} H ${(iconCx - 5).toFixed(1)}" /></g>`;

    return `<g id="node-${safeId}">
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${rx.toFixed(1)}" fill="${palette.nodeBg}" stroke="${accent.border}" stroke-width="${strokeWidth}" />
      <circle cx="${iconCx.toFixed(1)}" cy="${iconCy.toFixed(1)}" r="15" fill="${accent.softBg}" />
      ${iconMarkup}
      ${renderLines(labelLines, textX, textStartY, 17, labelFontSize, palette.titleText, 600)}
      ${renderLines(descLines, textX, textStartY + labelLines.length * 17, 15, descFontSize, palette.metaText, 400)}
    </g>`;
  }

  if (type === 'decision') {
    const cx = x + width / 2;
    const cy = y + height / 2;
    const points = `${cx.toFixed(1)},${(y + 2).toFixed(1)} ${(x + width - 2).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(y + height - 2).toFixed(1)} ${(x + 2).toFixed(1)},${cy.toFixed(1)}`;
    const totalTextH = 16 + labelLines.length * 16;
    const tagY = cy - totalTextH / 2 + 6;
    const labelStartY = tagY + 16;

    return `<g id="node-${safeId}">
      <polygon points="${points}" fill="${palette.nodeBg}" stroke="${accent.border}" stroke-width="1.8" stroke-linejoin="round" />
      <text x="${cx.toFixed(1)}" y="${tagY.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${accent.text}" font-family="${FONT_STACK}" font-size="9.5" font-weight="700" letter-spacing="0.06em">DECISION</text>
      ${renderLines(labelLines, cx, labelStartY, 16, labelFontSize, palette.titleText, 600, 'middle')}
    </g>`;
  }

  if (type === 'io') {
    const skew = 16;
    const points = `${(x + skew).toFixed(1)},${(y + 2).toFixed(1)} ${(x + width - 2).toFixed(1)},${(y + 2).toFixed(1)} ${(x + width - skew).toFixed(1)},${(y + height - 2).toFixed(1)} ${(x + 2).toFixed(1)},${(y + height - 2).toFixed(1)}`;
    const textX = x + 28;
    const totalTextH = 16 + labelLines.length * 17 + descLines.length * 15;
    const tagY = y + (height - totalTextH) / 2 + 6;
    const labelStartY = tagY + 16;

    return `<g id="node-${safeId}">
      <polygon points="${points}" fill="${palette.nodeBg}" stroke="${accent.border}" stroke-width="1.75" stroke-linejoin="round" />
      <g stroke="${accent.text}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M ${textX.toFixed(1)} ${(tagY - 2).toFixed(1)} H ${(textX + 9).toFixed(1)}" />
        <path d="M ${(textX + 6.5).toFixed(1)} ${(tagY - 4.5).toFixed(1)} L ${(textX + 9).toFixed(1)} ${(tagY - 2).toFixed(1)} L ${(textX + 6.5).toFixed(1)} ${(tagY + 0.5).toFixed(1)}" />
        <path d="M ${(textX + 9).toFixed(1)} ${(tagY + 2).toFixed(1)} H ${textX.toFixed(1)}" />
        <path d="M ${(textX + 2.5).toFixed(1)} ${(tagY - 0.5).toFixed(1)} L ${textX.toFixed(1)} ${(tagY + 2).toFixed(1)} L ${(textX + 2.5).toFixed(1)} ${(tagY + 4.5).toFixed(1)}" />
      </g>
      <text x="${(textX + 14).toFixed(1)}" y="${tagY.toFixed(1)}" text-anchor="start" dominant-baseline="central" fill="${palette.metaText}" font-family="${FONT_STACK}" font-size="9.5" font-weight="700" letter-spacing="0.06em">I/O</text>
      ${renderLines(labelLines, textX, labelStartY, 17, labelFontSize, palette.titleText, 600)}
      ${renderLines(descLines, textX, labelStartY + labelLines.length * 17, 15, descFontSize, palette.descText, 400, 'start', descIsMono)}
    </g>`;
  }

  if (type === 'database') {
    const cx = x + width / 2;
    const rx = width / 2 - 2;
    const capRy = 11;
    const capY = y + 13;
    const bottomY = y + height - 13;
    const bodyPath = `M ${(x + 2).toFixed(1)} ${capY.toFixed(1)} L ${(x + 2).toFixed(1)} ${bottomY.toFixed(1)} A ${rx.toFixed(1)} ${capRy} 0 0 0 ${(x + width - 2).toFixed(1)} ${bottomY.toFixed(1)} L ${(x + width - 2).toFixed(1)} ${capY.toFixed(1)}`;
    const iconBoxX = x + 16;
    const bodyCenterY = (capY + capRy + bottomY) / 2;
    const textX = x + 52;
    const totalTextH = labelLines.length * 17 + descLines.length * 15;
    const textStartY = bodyCenterY - totalTextH / 2 + 8;

    return `<g id="node-${safeId}">
      <path d="${bodyPath}" fill="${palette.nodeBg}" stroke="${accent.border}" stroke-width="1.75" stroke-linejoin="round" />
      <ellipse cx="${cx.toFixed(1)}" cy="${capY.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${capRy}" fill="${palette.nodeSurfaceMuted}" stroke="${accent.border}" stroke-width="1.75" />
      <rect x="${iconBoxX.toFixed(1)}" y="${(bodyCenterY - 14).toFixed(1)}" width="28" height="28" rx="7" fill="${accent.softBg}" />
      <g stroke="${accent.text}" stroke-width="1.5" fill="none">
        <ellipse cx="${(iconBoxX + 14).toFixed(1)}" cy="${(bodyCenterY - 4.5).toFixed(1)}" rx="6.5" ry="2.5" />
        <path d="M ${(iconBoxX + 7.5).toFixed(1)} ${(bodyCenterY - 4.5).toFixed(1)} V ${(bodyCenterY + 4.5).toFixed(1)} A 6.5 2.5 0 0 0 ${(iconBoxX + 20.5).toFixed(1)} ${(bodyCenterY + 4.5).toFixed(1)} V ${(bodyCenterY - 4.5).toFixed(1)}" />
        <path d="M ${(iconBoxX + 7.5).toFixed(1)} ${bodyCenterY.toFixed(1)} A 6.5 2.5 0 0 0 ${(iconBoxX + 20.5).toFixed(1)} ${bodyCenterY.toFixed(1)}" />
      </g>
      ${renderLines(labelLines, textX, textStartY, 17, labelFontSize, palette.titleText, 600)}
      ${renderLines(descLines, textX, textStartY + labelLines.length * 17, 15, descFontSize, palette.descText, 400)}
    </g>`;
  }

  if (type === 'note') {
    const labelStartY = y + 21;
    const descStartY = labelStartY + labelLines.length * 15 + 7;
    return `<g id="node-${safeId}">
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="12" ry="12" fill="${accent.noteBg}" stroke="${accent.noteBorder}" stroke-width="1.5" stroke-dasharray="6 4" />
      <rect x="${(x + 14).toFixed(1)}" y="${(y + 15).toFixed(1)}" width="12" height="12" rx="2" fill="none" stroke="${accent.text}" stroke-width="1.5" />
      <line x1="${(x + 17).toFixed(1)}" y1="${(y + 19.5).toFixed(1)}" x2="${(x + 23).toFixed(1)}" y2="${(y + 19.5).toFixed(1)}" stroke="${accent.text}" stroke-width="1.2" />
      <line x1="${(x + 17).toFixed(1)}" y1="${(y + 23).toFixed(1)}" x2="${(x + 21).toFixed(1)}" y2="${(y + 23).toFixed(1)}" stroke="${accent.text}" stroke-width="1.2" />
      ${renderLines(labelLines.map((l) => l.toUpperCase()), x + 32, labelStartY, 15, 10.5, palette.metaText, 700)}
      ${renderLines(descLines, x + 14, descStartY, 17, descFontSize, palette.descText, 400)}
    </g>`;
  }

  // Process node (rounded card with clipped top accent strip)
  const clipId = `clip-${safeId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const tagY = y + 23;
  const labelStartY = y + 43;
  const descStartY = labelStartY + labelLines.length * 17 + 1;

  return `<g id="node-${safeId}">
    <defs>
      <clipPath id="${clipId}">
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="12" ry="12" />
      </clipPath>
    </defs>
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="12" ry="12" fill="${palette.nodeBg}" stroke="${palette.nodeBorder}" stroke-width="1.5" />
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="5" fill="${accent.solid}" clip-path="url(#${clipId})" />
    <rect x="${(x + 14).toFixed(1)}" y="${(tagY - 9).toFixed(1)}" width="18" height="18" rx="5" fill="${accent.softBg}" />
    <rect x="${(x + 18.5).toFixed(1)}" y="${(tagY - 4.5).toFixed(1)}" width="9" height="9" rx="1.5" fill="none" stroke="${accent.text}" stroke-width="1.4" />
    <text x="${(x + 39).toFixed(1)}" y="${tagY.toFixed(1)}" text-anchor="start" dominant-baseline="central" fill="${palette.metaText}" font-family="${FONT_STACK}" font-size="9.5" font-weight="700" letter-spacing="0.06em">PROCESS</text>
    ${renderLines(labelLines, x + 15, labelStartY, 17, labelFontSize, palette.titleText, 600)}
    ${renderLines(descLines, x + 15, descStartY, 15, descFontSize, palette.descText, 400)}
  </g>`;
}

/**
 * Generates a self-contained, standards-compliant SVG string with explicit hex colors
 * (zero CSS variables, zero foreignObject, zero truncated text, crisp arrowheads & edge labels).
 */
export function renderWorkflowSvg(options: RenderSvgOptions): RenderSvgResult {
  const {
    nodes,
    edges,
    background,
    theme,
    padding = 48,
    title = 'FlowCraft Diagram',
  } = options;

  const { palette, resolvedTheme, isTransparent } = resolvePalette(
    background,
    theme
  );

  if (nodes.length === 0) {
    const width = 480;
    const height = 240;
    const bgRect = palette.canvasBg
      ? `<rect width="${width}" height="${height}" fill="${palette.canvasBg}" />`
      : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <title>${escapeXml(title)}</title>
  ${bgRect}
  <text x="${width / 2}" y="${height / 2}" text-anchor="middle" dominant-baseline="central" fill="${palette.metaText}" font-family="${FONT_STACK}" font-size="14" font-weight="500">Empty workflow</text>
</svg>`;
    return { svg, width, height, resolvedTheme, isTransparent };
  }

  const boxes = nodes.map(computeNodeBox);
  const boxMap = new Map(boxes.map((box) => [box.node.id, box]));

  // Compute edge paths & label boxes BEFORE final bounding box so curved edges/labels never clip
  const renderedEdges: Array<{
    id: string;
    path: string;
    animated: boolean;
    label: string;
    labelX: number;
    labelY: number;
    labelW: number;
    labelH: number;
  }> = [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }

  for (const edge of edges) {
    const sourceBox = boxMap.get(edge.source);
    const targetBox = boxMap.get(edge.target);
    if (!sourceBox || !targetBox) continue;

    const geom = computeEdgeGeometry(edge, sourceBox, targetBox);
    const label = typeof edge.label === 'string' ? edge.label.trim() : '';
    const labelW = label ? Math.ceil(estimateTextWidth(label, 11, true) + 18) : 0;
    const labelH = label ? 22 : 0;

    // Expand bounds conservatively for smooth-step offsets, curves, and edge labels
    minX = Math.min(minX, sourceBox.x - 28, targetBox.x - 28);
    minY = Math.min(minY, sourceBox.y - 28, targetBox.y - 28);
    maxX = Math.max(
      maxX,
      sourceBox.x + sourceBox.width + 28,
      targetBox.x + targetBox.width + 28
    );
    maxY = Math.max(
      maxY,
      sourceBox.y + sourceBox.height + 28,
      targetBox.y + targetBox.height + 28
    );

    if (label) {
      minX = Math.min(minX, geom.labelX - labelW / 2 - 8);
      minY = Math.min(minY, geom.labelY - labelH / 2 - 8);
      maxX = Math.max(maxX, geom.labelX + labelW / 2 + 8);
      maxY = Math.max(maxY, geom.labelY + labelH / 2 + 8);
    }

    renderedEdges.push({
      id: edge.id,
      path: geom.path,
      animated: Boolean(edge.animated),
      label,
      labelX: geom.labelX,
      labelY: geom.labelY,
      labelW,
      labelH,
    });
  }

  const width = Math.max(320, Math.ceil(maxX - minX + padding * 2));
  const height = Math.max(240, Math.ceil(maxY - minY + padding * 2));
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  const bgRect = palette.canvasBg
    ? `<rect width="${width}" height="${height}" fill="${palette.canvasBg}" />`
    : '';

  const edgePathsSvg = renderedEdges
    .map((edge) => {
      const dash = edge.animated ? ' stroke-dasharray="7 5"' : '';
      return `<path id="edge-${escapeXml(edge.id)}" d="${edge.path}" fill="none" stroke="${palette.edgeStroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${dash} marker-end="url(#fc-arrow)" />`;
    })
    .join('\n    ');

  const edgeLabelsSvg = renderedEdges
    .filter((edge) => edge.label)
    .map((edge) => {
      const rx = edge.labelX - edge.labelW / 2;
      const ry = edge.labelY - edge.labelH / 2;
      return `<g id="edge-label-${escapeXml(edge.id)}">
      <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${edge.labelW.toFixed(1)}" height="${edge.labelH.toFixed(1)}" rx="6" ry="6" fill="${palette.edgeLabelBg}" stroke="${palette.edgeLabelBorder}" stroke-width="1.25" />
      <text x="${edge.labelX.toFixed(1)}" y="${edge.labelY.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${palette.edgeLabelText}" font-family="${FONT_STACK}" font-size="11" font-weight="600">${escapeXml(edge.label)}</text>
    </g>`;
    })
    .join('\n    ');

  const nodesSvg = boxes.map((box) => renderNodeSvg(box, palette)).join('\n    ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <title>${escapeXml(title)}</title>
  <defs>
    <marker id="fc-arrow" viewBox="0 0 12 12" refX="10.2" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M 1 1.5 L 11 6 L 1 10.5 z" fill="${palette.edgeStroke}" />
    </marker>
  </defs>
  ${bgRect}
  <g transform="translate(${offsetX.toFixed(1)}, ${offsetY.toFixed(1)})">
    <g id="edges">
    ${edgePathsSvg}
    </g>
    <g id="nodes">
    ${nodesSvg}
    </g>
    <g id="edge-labels">
    ${edgeLabelsSvg}
    </g>
  </g>
</svg>`;

  return {
    svg,
    width,
    height,
    resolvedTheme,
    isTransparent,
  };
}
