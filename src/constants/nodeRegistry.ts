import type {
  AccentColor,
  FlowNodeType,
  NodeCategoryMeta,
  NodePaletteDefinition,
} from '@/types/flow';

export const NODE_CATEGORIES: NodeCategoryMeta[] = [
  { id: 'control', label: 'Flow Control' },
  { id: 'logic', label: 'Actions & Logic' },
  { id: 'data', label: 'Data & Storage' },
  { id: 'annotation', label: 'Annotations' },
];

export const NODE_DEFINITIONS: NodePaletteDefinition[] = [
  {
    type: 'start',
    label: 'Start',
    shortLabel: 'Start',
    category: 'control',
    description: 'Entry point that triggers the workflow.',
    defaultColor: 'emerald',
    defaultWidth: 180,
    defaultHeight: 56,
  },
  {
    type: 'end',
    label: 'End',
    shortLabel: 'End',
    category: 'control',
    description: 'Terminal point where execution completes.',
    defaultColor: 'rose',
    defaultWidth: 180,
    defaultHeight: 56,
  },
  {
    type: 'process',
    label: 'Process',
    shortLabel: 'Process',
    category: 'logic',
    description: 'Operation, transformation, or task step.',
    defaultColor: 'indigo',
    defaultWidth: 208,
    defaultHeight: 72,
  },
  {
    type: 'decision',
    label: 'Decision',
    shortLabel: 'Decision',
    category: 'logic',
    description: 'Conditional branch with multiple outcomes.',
    defaultColor: 'amber',
    defaultWidth: 168,
    defaultHeight: 112,
  },
  {
    type: 'io',
    label: 'Input / Output',
    shortLabel: 'I/O',
    category: 'data',
    description: 'External input, API call, or output payload.',
    defaultColor: 'sky',
    defaultWidth: 208,
    defaultHeight: 68,
  },
  {
    type: 'database',
    label: 'Database',
    shortLabel: 'Database',
    category: 'data',
    description: 'Read, write, or query persistent storage.',
    defaultColor: 'violet',
    defaultWidth: 196,
    defaultHeight: 78,
  },
  {
    type: 'note',
    label: 'Text Note',
    shortLabel: 'Note',
    category: 'annotation',
    description: 'Freeform context, comment, or callout.',
    defaultColor: 'slate',
    defaultWidth: 210,
    defaultHeight: 92,
  },
];

export const NODE_DEFINITION_MAP: Record<FlowNodeType, NodePaletteDefinition> =
  NODE_DEFINITIONS.reduce(
    (acc, item) => {
      acc[item.type] = item;
      return acc;
    },
    {} as Record<FlowNodeType, NodePaletteDefinition>
  );

export interface AccentTokenSet {
  label: string;
  swatch: string;
  border: string;
  softBg: string;
  text: string;
  badgeBg: string;
  ring: string;
}

export const ACCENT_TOKENS: Record<AccentColor, AccentTokenSet> = {
  emerald: {
    label: 'Emerald',
    swatch: 'bg-emerald-500',
    border: 'border-emerald-500/45',
    softBg: 'bg-emerald-500/10',
    text: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    ring: 'ring-emerald-500/30',
  },
  rose: {
    label: 'Rose',
    swatch: 'bg-rose-500',
    border: 'border-rose-500/45',
    softBg: 'bg-rose-500/10',
    text: 'text-rose-600 dark:text-rose-400',
    badgeBg: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    ring: 'ring-rose-500/30',
  },
  indigo: {
    label: 'Indigo',
    swatch: 'bg-indigo-500',
    border: 'border-indigo-500/45',
    softBg: 'bg-indigo-500/10',
    text: 'text-indigo-600 dark:text-indigo-400',
    badgeBg: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    ring: 'ring-indigo-500/30',
  },
  amber: {
    label: 'Amber',
    swatch: 'bg-amber-500',
    border: 'border-amber-500/50',
    softBg: 'bg-amber-500/12',
    text: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-500/30',
  },
  sky: {
    label: 'Sky',
    swatch: 'bg-sky-500',
    border: 'border-sky-500/45',
    softBg: 'bg-sky-500/10',
    text: 'text-sky-600 dark:text-sky-400',
    badgeBg: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
    ring: 'ring-sky-500/30',
  },
  violet: {
    label: 'Violet',
    swatch: 'bg-violet-500',
    border: 'border-violet-500/45',
    softBg: 'bg-violet-500/10',
    text: 'text-violet-600 dark:text-violet-400',
    badgeBg: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
    ring: 'ring-violet-500/30',
  },
  slate: {
    label: 'Slate',
    swatch: 'bg-slate-500',
    border: 'border-slate-400/50 dark:border-slate-500/50',
    softBg: 'bg-slate-500/10',
    text: 'text-slate-600 dark:text-slate-300',
    badgeBg: 'bg-slate-500/12 text-slate-700 dark:text-slate-300',
    ring: 'ring-slate-500/30',
  },
};

export const MINIMAP_NODE_COLORS: Record<FlowNodeType, string> = {
  start: '#10b981',
  end: '#f43f5e',
  process: '#6366f1',
  decision: '#f59e0b',
  io: '#0ea5e9',
  database: '#8b5cf6',
  note: '#94a3b8',
};
