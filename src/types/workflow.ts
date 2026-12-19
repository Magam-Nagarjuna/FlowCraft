import type { AccentColor, FlowEdge, FlowNode } from './flow.ts';

export const WORKFLOW_SCHEMA_VERSION = 1;

export interface WorkflowViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface WorkflowRecord {
  schemaVersion: typeof WORKFLOW_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: WorkflowViewport;
}

export interface WorkflowLibraryState {
  schemaVersion: typeof WORKFLOW_SCHEMA_VERSION;
  activeWorkflowId: string;
  workflows: WorkflowRecord[];
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export type LayoutDirection = 'TB' | 'LR';

export interface LayoutOptions {
  direction: LayoutDirection;
  nodeSpacing?: number;
  rankSpacing?: number;
}

export type ExportBackground = 'theme' | 'light' | 'dark' | 'transparent';

export type ValidationSeverity = 'warning' | 'error';

export type ValidationCode =
  | 'missing-start'
  | 'missing-end'
  | 'disconnected-node'
  | 'unreachable-node'
  | 'decision-branches'
  | 'invalid-edge-ref';

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  code: ValidationCode;
  message: string;
  nodeIds?: string[];
  edgeIds?: string[];
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  accent: AccentColor;
  nodes: FlowNode[];
  edges: FlowEdge[];
}
