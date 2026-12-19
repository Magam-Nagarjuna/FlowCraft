import type { FlowEdge, FlowNode } from '@/types/flow';

/**
 * Starter diagram demonstrating all 7 FlowCraft node types
 * and the light/dark design tokens established in Phase 1.
 */
export const INITIAL_NODES: FlowNode[] = [
  {
    id: 'node-start',
    type: 'start',
    position: { x: 260, y: 20 },
    data: {
      nodeType: 'start',
      label: 'Trigger Checkout',
      description: 'Customer clicks Pay Now',
      color: 'emerald',
    },
  },
  {
    id: 'node-io',
    type: 'io',
    position: { x: 246, y: 120 },
    data: {
      nodeType: 'io',
      label: 'Payment Payload',
      description: 'POST /api/payments',
      color: 'sky',
    },
  },
  {
    id: 'node-process',
    type: 'process',
    position: { x: 246, y: 236 },
    data: {
      nodeType: 'process',
      label: 'Validate & Authorize',
      description: 'Verify card, fraud & balance',
      color: 'indigo',
    },
  },
  {
    id: 'node-decision',
    type: 'decision',
    position: { x: 266, y: 356 },
    data: {
      nodeType: 'decision',
      label: 'Approved?',
      description: 'Check gateway status',
      color: 'amber',
    },
  },
  {
    id: 'node-db',
    type: 'database',
    position: { x: 96, y: 520 },
    data: {
      nodeType: 'database',
      label: 'Orders DB',
      description: 'Persist paid order',
      color: 'violet',
    },
  },
  {
    id: 'node-end-ok',
    type: 'end',
    position: { x: 104, y: 650 },
    data: {
      nodeType: 'end',
      label: 'Order Confirmed',
      description: 'Send receipt email',
      color: 'emerald',
    },
  },
  {
    id: 'node-end-fail',
    type: 'end',
    position: { x: 420, y: 540 },
    data: {
      nodeType: 'end',
      label: 'Payment Declined',
      description: 'Prompt retry',
      color: 'rose',
    },
  },
  {
    id: 'node-note',
    type: 'note',
    position: { x: 520, y: 236 },
    data: {
      nodeType: 'note',
      label: 'Retry Policy',
      description: 'Idempotency key prevents duplicate charges during transient timeouts.',
      color: 'slate',
    },
  },
];

export const INITIAL_EDGES: FlowEdge[] = [
  {
    id: 'edge-start-io',
    source: 'node-start',
    target: 'node-io',
    type: 'smoothstep',
  },
  {
    id: 'edge-io-process',
    source: 'node-io',
    target: 'node-process',
    type: 'smoothstep',
  },
  {
    id: 'edge-process-decision',
    source: 'node-process',
    target: 'node-decision',
    type: 'smoothstep',
  },
  {
    id: 'edge-decision-db',
    source: 'node-decision',
    sourceHandle: 'bottom',
    target: 'node-db',
    type: 'smoothstep',
    label: 'Yes',
  },
  {
    id: 'edge-db-ok',
    source: 'node-db',
    target: 'node-end-ok',
    type: 'smoothstep',
  },
  {
    id: 'edge-decision-fail',
    source: 'node-decision',
    sourceHandle: 'right',
    target: 'node-end-fail',
    type: 'smoothstep',
    label: 'No',
  },
];
