import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WORKFLOW_TEMPLATES } from '../src/data/templates.ts';
import { computeAutoLayout } from '../src/utils/autoLayout.ts';
import { createNode } from '../src/utils/flowGraph.ts';
import { validateAndParseWorkflow } from '../src/utils/workflowSchema.ts';
import { validateWorkflowGraph } from '../src/utils/workflowValidation.ts';
import type { FlowEdge } from '../src/types/flow.ts';

describe('Workflow templates integrity', () => {
  it('includes all 8 required templates with valid schemas and clean graphs', () => {
    const names = WORKFLOW_TEMPLATES.map((t) => t.name);
    const required = [
      'User Authentication Flow',
      'CI/CD Deployment Pipeline',
      'REST API Request Lifecycle',
      'E-Commerce Checkout',
      'Bug Tracking and Resolution',
      'Employee Leave Approval',
      'Banking Loan Approval',
      'Blank Workflow',
    ];

    for (const expected of required) {
      assert.ok(names.includes(expected), `Missing template: ${expected}`);
    }

    for (const template of WORKFLOW_TEMPLATES) {
      const parsed = validateAndParseWorkflow({
        schemaVersion: 1,
        id: template.id,
        name: template.name,
        nodes: template.nodes,
        edges: template.edges,
      });
      assert.equal(parsed.ok, true, `Template "${template.name}" failed schema check`);

      const issues = validateWorkflowGraph(template.nodes, template.edges);
      const errors = issues.filter((issue) => issue.severity === 'error');
      assert.equal(
        errors.length,
        0,
        `Template "${template.name}" has validation errors: ${errors.map((e) => e.message).join(', ')}`
      );
    }
  });
});

describe('Automatic layout with @dagrejs/dagre', () => {
  it('lays out graphs in TB and LR directions', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 'a' }),
      createNode('process', { x: 0, y: 0 }, { id: 'b' }),
      createNode('end', { x: 0, y: 0 }, { id: 'c' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'b', target: 'c' },
    ];

    const tb = computeAutoLayout(nodes, edges, { direction: 'TB' });
    const [tbA, tbB, tbC] = tb.nodes;
    assert.ok(tbA.position.y < tbB.position.y && tbB.position.y < tbC.position.y);
    assert.equal(tb.edges[0].sourceHandle, 'bottom');
    assert.equal(tb.edges[0].targetHandle, 'top');

    const lr = computeAutoLayout(nodes, edges, { direction: 'LR' });
    const [lrA, lrB, lrC] = lr.nodes;
    assert.ok(lrA.position.x < lrB.position.x && lrB.position.x < lrC.position.x);
    assert.equal(lr.edges[0].sourceHandle, 'right');
    assert.equal(lr.edges[0].targetHandle, 'left');
  });

  it('handles cycles, disconnected components, and text notes cleanly', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 's' }),
      createNode('process', { x: 0, y: 0 }, { id: 'p' }),
      createNode('decision', { x: 0, y: 0 }, { id: 'd' }),
      createNode('end', { x: 0, y: 0 }, { id: 'e' }),
      createNode('process', { x: 0, y: 0 }, { id: 'orphan' }),
      createNode('note', { x: 0, y: 0 }, { id: 'note1' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e1', source: 's', target: 'p' },
      { id: 'e2', source: 'p', target: 'd' },
      { id: 'e3', source: 'd', target: 'p', label: 'Retry' }, // Cycle
      { id: 'e4', source: 'd', target: 'e', label: 'Done' },
    ];

    const result = computeAutoLayout(nodes, edges, {
      direction: 'TB',
      nodeSpacing: 64,
      rankSpacing: 96,
    });

    assert.equal(result.nodes.length, nodes.length);
    for (const node of result.nodes) {
      assert.ok(Number.isFinite(node.position.x));
      assert.ok(Number.isFinite(node.position.y));
    }

    // Text note placed to the right of main graph nodes
    const noteNode = result.nodes.find((n) => n.id === 'note1')!;
    const mainNodes = result.nodes.filter((n) => n.id !== 'note1');
    const maxMainX = Math.max(...mainNodes.map((n) => n.position.x));
    assert.ok(noteNode.position.x > maxMainX);
  });
});
