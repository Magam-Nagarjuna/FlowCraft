import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNode } from '../src/utils/flowGraph.ts';
import { validateWorkflowGraph } from '../src/utils/workflowValidation.ts';
import type { FlowEdge } from '../src/types/flow.ts';

describe('Workflow graph validation', () => {
  it('detects missing Start and End nodes', () => {
    const nodes = [createNode('process', { x: 0, y: 0 }, { id: 'p1' })];
    const issues = validateWorkflowGraph(nodes, []);
    const codes = issues.map((item) => item.code);

    assert.ok(codes.includes('missing-start'));
    assert.ok(codes.includes('missing-end'));
    assert.ok(codes.includes('disconnected-node'));
  });

  it('detects unreachable nodes, insufficient decision branches, and broken edge refs', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 's' }),
      createNode('decision', { x: 0, y: 100 }, { id: 'd' }),
      createNode('end', { x: 0, y: 200 }, { id: 'e' }),
      createNode('process', { x: 300, y: 100 }, { id: 'u1' }),
      createNode('process', { x: 300, y: 200 }, { id: 'u2' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e1', source: 's', target: 'd' },
      { id: 'e2', source: 'd', target: 'e' }, // Only 1 branch on decision
      { id: 'e3', source: 'u1', target: 'u2' }, // Connected to each other, unreachable from Start
      { id: 'e-bad', source: 's', target: 'does-not-exist' },
    ];

    const issues = validateWorkflowGraph(nodes, edges);
    assert.ok(issues.some((i) => i.code === 'invalid-edge-ref' && i.severity === 'error'));
    assert.ok(issues.some((i) => i.code === 'decision-branches' && i.nodeIds?.includes('d')));
    assert.ok(issues.some((i) => i.code === 'unreachable-node' && i.nodeIds?.includes('u1')));
    assert.ok(issues.some((i) => i.code === 'unreachable-node' && i.nodeIds?.includes('u2')));
  });

  it('does NOT treat valid feedback cycles as errors', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 's' }),
      createNode('process', { x: 0, y: 100 }, { id: 'fix' }),
      createNode('decision', { x: 0, y: 200 }, { id: 'qa' }),
      createNode('end', { x: 0, y: 300 }, { id: 'done' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e1', source: 's', target: 'fix' },
      { id: 'e2', source: 'fix', target: 'qa' },
      { id: 'e3', source: 'qa', target: 'fix', label: 'Reopen' }, // Legitimate loop
      { id: 'e4', source: 'qa', target: 'done', label: 'Pass' },
    ];

    const issues = validateWorkflowGraph(nodes, edges);
    assert.equal(issues.length, 0);
  });

  it('ignores Text Notes when checking disconnected or unreachable nodes', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 's' }),
      createNode('end', { x: 0, y: 100 }, { id: 'e' }),
      createNode('note', { x: 200, y: 50 }, { id: 'note-1' }),
    ];
    const edges: FlowEdge[] = [{ id: 'e1', source: 's', target: 'e' }];

    const issues = validateWorkflowGraph(nodes, edges);
    assert.equal(issues.length, 0);
  });
});
