import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNode } from '../src/utils/flowGraph.ts';
import {
  createWorkflowRecord,
  duplicateWorkflowRecord,
  exportWorkflowToJson,
  parseWorkflowJson,
  slugifyFilename,
  validateAndParseWorkflow,
} from '../src/utils/workflowSchema.ts';
import { WORKFLOW_SCHEMA_VERSION } from '../src/types/workflow.ts';

describe('Workflow schema serialization & JSON round-trip', () => {
  it('creates and duplicates workflows with unique IDs and timestamps', () => {
    const start = createNode('start', { x: 10, y: 20 }, { id: 's1' });
    const end = createNode('end', { x: 10, y: 140 }, { id: 'e1' });
    const edge = { id: 'ed1', source: 's1', target: 'e1', type: 'smoothstep' as const };

    const original = createWorkflowRecord(
      'Payment Flow',
      [start, end],
      [edge],
      { x: 50, y: 25, zoom: 1.25 }
    );
    assert.equal(original.schemaVersion, WORKFLOW_SCHEMA_VERSION);
    assert.equal(original.name, 'Payment Flow');
    assert.ok(original.id.startsWith('wf-'));

    const duplicated = duplicateWorkflowRecord(original);
    assert.notEqual(duplicated.id, original.id);
    assert.equal(duplicated.name, 'Payment Flow (Copy)');
    assert.equal(duplicated.nodes.length, 2);
    assert.equal(duplicated.edges.length, 1);
    assert.deepEqual(duplicated.viewport, original.viewport);
  });

  it('strips temporary selection state and preserves full diagram on round-trip', () => {
    const n1 = createNode('start', { x: 0, y: 0 }, { id: 's1', label: 'Begin', selected: true });
    const n2 = createNode('decision', { x: 0, y: 120 }, { id: 'd1', label: 'Valid?', color: 'amber' });
    const n3 = createNode('end', { x: 0, y: 260 }, { id: 'e1', label: 'Done' });

    const record = createWorkflowRecord(
      'Round Trip Flow',
      [n1, n2, n3],
      [
        {
          id: 'edge-1',
          source: 's1',
          target: 'd1',
          sourceHandle: 'bottom',
          targetHandle: 'top',
          type: 'smoothstep',
          selected: true,
        },
        {
          id: 'edge-2',
          source: 'd1',
          target: 'e1',
          sourceHandle: 'bottom',
          targetHandle: 'top',
          type: 'default',
          label: 'Yes',
          animated: true,
        },
      ],
      { x: -120, y: 40, zoom: 0.85 }
    );

    const json = exportWorkflowToJson(record);
    const parsed = parseWorkflowJson(json);

    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.workflow.name, 'Round Trip Flow');
    assert.equal(parsed.workflow.nodes.length, 3);
    assert.equal(parsed.workflow.edges.length, 2);
    assert.equal(parsed.workflow.nodes[0].selected, undefined);
    assert.equal(parsed.workflow.edges[0].selected, undefined);
    assert.equal(parsed.workflow.edges[1].label, 'Yes');
    assert.equal(parsed.workflow.edges[1].animated, true);
    assert.equal(parsed.workflow.edges[1].type, 'default');
    assert.deepEqual(parsed.workflow.viewport, { x: -120, y: 40, zoom: 0.85 });
  });

  it('rejects malformed JSON and incompatible schema versions', () => {
    const badJson = parseWorkflowJson('{not valid json');
    assert.equal(badJson.ok, false);

    const wrongVersion = validateAndParseWorkflow({
      schemaVersion: 99,
      nodes: [],
      edges: [],
    });
    assert.equal(wrongVersion.ok, false);
    if (!wrongVersion.ok) {
      assert.match(wrongVersion.error, /schema version/i);
    }
  });

  it('rejects unsupported node types, duplicate IDs, bad positions, and dangling edges', () => {
    const badType = validateAndParseWorkflow({
      schemaVersion: 1,
      nodes: [{ id: 'a', type: 'unknown', position: { x: 0, y: 0 }, data: { label: 'Bad' } }],
      edges: [],
    });
    assert.equal(badType.ok, false);

    const dupIds = validateAndParseWorkflow({
      schemaVersion: 1,
      nodes: [
        { id: 'dup', type: 'start', position: { x: 0, y: 0 }, data: { label: 'A' } },
        { id: 'dup', type: 'end', position: { x: 100, y: 0 }, data: { label: 'B' } },
      ],
      edges: [],
    });
    assert.equal(dupIds.ok, false);

    const badPosition = validateAndParseWorkflow({
      schemaVersion: 1,
      nodes: [{ id: 'a', type: 'start', position: { x: 'oops', y: 0 }, data: { label: 'A' } }],
      edges: [],
    });
    assert.equal(badPosition.ok, false);

    const danglingEdge = validateAndParseWorkflow({
      schemaVersion: 1,
      nodes: [{ id: 'a', type: 'start', position: { x: 0, y: 0 }, data: { label: 'A' } }],
      edges: [{ id: 'e1', source: 'a', target: 'ghost' }],
    });
    assert.equal(danglingEdge.ok, false);
  });

  it('sanitizes control characters and slugifies filenames', () => {
    const parsed = validateAndParseWorkflow({
      schemaVersion: 1,
      name: 'CI/CD Pipeline!',
      nodes: [
        {
          id: 'n1',
          type: 'process',
          position: { x: 0, y: 0 },
          data: { label: 'Clean\u0000Title', color: 'not-a-color' },
        },
      ],
      edges: [],
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.workflow.nodes[0].data.label, 'CleanTitle');
    assert.equal(parsed.workflow.nodes[0].data.color, 'indigo');
    assert.equal(slugifyFilename('E-Commerce Checkout!'), 'e-commerce-checkout');
    assert.equal(slugifyFilename('   '), 'flowcraft-workflow');
  });
});
