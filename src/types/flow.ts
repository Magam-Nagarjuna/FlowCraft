import type { Edge, Node } from '@xyflow/react';

export type ThemeMode = 'light' | 'dark';

export type FlowNodeType =
  | 'start'
  | 'end'
  | 'process'
  | 'decision'
  | 'io'
  | 'database'
  | 'note';

export type NodeCategory = 'control' | 'logic' | 'data' | 'annotation';

export type AccentColor =
  | 'emerald'
  | 'rose'
  | 'indigo'
  | 'amber'
  | 'sky'
  | 'violet'
  | 'slate';

export interface FlowNodeData extends Record<string, unknown> {
  label: string;
  description?: string;
  color: AccentColor;
  nodeType: FlowNodeType;
}

export type FlowNode = Node<FlowNodeData, FlowNodeType>;
export type FlowEdge = Edge;

export interface NodePaletteDefinition {
  type: FlowNodeType;
  label: string;
  shortLabel: string;
  category: NodeCategory;
  description: string;
  defaultColor: AccentColor;
  defaultWidth: number;
  defaultHeight: number;
}

export interface NodeCategoryMeta {
  id: NodeCategory;
  label: string;
}

export interface HistorySnapshot {
  nodes: FlowNode[];
  edges: FlowEdge[];
}
