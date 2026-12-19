import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addNodeToGraph,
  createEdgeFromConnection,
  createNode,
  deleteElementsFromGraph,
  duplicateNodesInGraph,
  haveNodePositionsChanged,
  updateEdgeInGraph,
  updateNodeDataInGraph,
  validateConnection,
} from '../src/utils/flowGraph.ts';
import type { FlowEdge, FlowNode, FlowNodeType } from '../src/types/flow.ts';

describe('Node creation and management', () => {
  it('creates all 7 node types with unique IDs and defaults', () => {
    const types: FlowNodeType[] = [
      'start',
      'end',
      'process',
      'decision',
      'io',
      'database',
      'note',
    ];
    const ids = new Set<string>();

    for (const type of types) {
      const node = createNode(type, { x: 100.4, y: 200.6 });
      assert.equal(node.type, type);
      assert.equal(node.data.nodeType, type);
      assert.deepEqual(node.position, { x: 100, y: 201 });
      assert.ok(!ids.has(node.id), `Duplicate ID generated for ${type}`);
      ids.add(node.id);
    }
  });

  it('adds a node and selects only the newly added node', () => {
    const existing = createNode('start', { x: 0, y: 0 }, { id: 's1', selected: true });
    const existingEdge: FlowEdge = {
      id: 'e1',
      source: 's1',
      target: 'p1',
      selected: true,
    };
    const nextNode = createNode('process', { x: 120, y: 40 }, { id: 'p2' });

    const result = addNodeToGraph([existing], [existingEdge], nextNode);
    assert.equal(result.nodes.length, 2);
    assert.equal(result.nodes[0].selected, false);
    assert.equal(result.nodes[1].id, 'p2');
    assert.equal(result.nodes[1].selected, true);
    assert.equal(result.edges[0].selected, false);
  });

  it('updates node properties and detects no-op edits', () => {
    const node = createNode('process', { x: 0, y: 0 }, { id: 'p1' });

    const noOp = updateNodeDataInGraph([node], 'p1', {
      label: node.data.label,
      color: node.data.color,
    });
    assert.equal(noOp.changed, false);

    const updated = updateNodeDataInGraph([node], 'p1', {
      label: 'Charge Card',
      description: 'Stripe charge API',
      color: 'emerald',
    });
    assert.equal(updated.changed, true);
    assert.equal(updated.nodes[0].data.label, 'Charge Card');
    assert.equal(updated.nodes[0].data.description, 'Stripe charge API');
    assert.equal(updated.nodes[0].data.color, 'emerald');
    // Original node remains unmutated
    assert.equal(node.data.label, 'Process Step');
  });

  it('duplicates selected nodes with offset positions and unique IDs', () => {
    const n1 = createNode('process', { x: 100, y: 100 }, { id: 'p1', label: 'Validate', selected: true });
    const n2 = createNode('decision', { x: 200, y: 200 }, { id: 'd1', label: 'Valid?', selected: true });
    const n3 = createNode('end', { x: 300, y: 300 }, { id: 'e1' });

    const result = duplicateNodesInGraph([n1, n2, n3], [], ['p1', 'd1'], {
      x: 40,
      y: 50,
    });

    assert.equal(result.nodes.length, 5);
    assert.equal(result.duplicatedIds.length, 2);
    assert.equal(result.nodes[0].selected, false);
    assert.equal(result.nodes[1].selected, false);

    const dup1 = result.nodes[3];
    const dup2 = result.nodes[4];
    assert.notEqual(dup1.id, 'p1');
    assert.deepEqual(dup1.position, { x: 140, y: 150 });
    assert.equal(dup1.data.label, 'Validate (Copy)');
    assert.equal(dup1.selected, true);

    assert.notEqual(dup2.id, 'd1');
    assert.deepEqual(dup2.position, { x: 240, y: 250 });
    assert.equal(dup2.data.label, 'Valid? (Copy)');
    assert.equal(dup2.selected, true);

    // Duplicating an already-copied label does not stack "(Copy) (Copy)"
    const dupAgain = duplicateNodesInGraph(result.nodes, [], [dup1.id]);
    assert.equal(dupAgain.nodes[dupAgain.nodes.length - 1].data.label, 'Validate (Copy)');
  });
});

describe('Node and edge deletion', () => {
  it('deletes single and multiple nodes and cascades connected edges', () => {
    const nodes: FlowNode[] = [
      createNode('start', { x: 0, y: 0 }, { id: 's' }),
      createNode('process', { x: 0, y: 100 }, { id: 'p1' }),
      createNode('process', { x: 200, y: 100 }, { id: 'p2' }),
      createNode('end', { x: 200, y: 200 }, { id: 'e' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e-s-p1', source: 's', target: 'p1' },
      { id: 'e-p1-p2', source: 'p1', target: 'p2' },
      { id: 'e-p2-e', source: 'p2', target: 'e' },
    ];

    const single = deleteElementsFromGraph(nodes, edges, ['p1'], []);
    assert.equal(single.changed, true);
    assert.deepEqual(single.nodes.map((n) => n.id), ['s', 'p2', 'e']);
    assert.deepEqual(single.edges.map((e) => e.id), ['e-p2-e']);

    const multi = deleteElementsFromGraph(nodes, edges, ['p1', 'p2'], []);
    assert.equal(multi.changed, true);
    assert.deepEqual(multi.nodes.map((n) => n.id), ['s', 'e']);
    assert.equal(multi.edges.length, 0);
  });

  it('reports unchanged when deleting non-existent elements', () => {
    const node = createNode('process', { x: 0, y: 0 }, { id: 'p1' });
    const res = deleteElementsFromGraph([node], [], ['missing'], ['missing-edge']);
    assert.equal(res.changed, false);
  });
});

describe('Edge validation and updates', () => {
  const nodes: FlowNode[] = [
    createNode('start', { x: 0, y: 0 }, { id: 'start-1' }),
    createNode('process', { x: 0, y: 100 }, { id: 'proc-1' }),
    createNode('decision', { x: 0, y: 200 }, { id: 'dec-1' }),
    createNode('end', { x: 0, y: 300 }, { id: 'end-1' }),
    createNode('note', { x: 200, y: 100 }, { id: 'note-1' }),
  ];

  const existingEdge: FlowEdge = {
    id: 'edge-1',
    source: 'start-1',
    target: 'proc-1',
    sourceHandle: 'bottom',
    targetHandle: 'top',
    type: 'smoothstep',
  };

  it('allows valid connections', () => {
    const result = validateConnection(
      {
        source: 'proc-1',
        target: 'dec-1',
        sourceHandle: 'bottom',
        targetHandle: 'top',
      },
      nodes,
      [existingEdge]
    );
    assert.equal(result.valid, true);
  });

  it('prevents self-connections', () => {
    const result = validateConnection(
      { source: 'proc-1', target: 'proc-1', sourceHandle: 'right', targetHandle: 'left' },
      nodes,
      []
    );
    assert.equal(result.valid, false);
    assert.match(result.reason ?? '', /self/i);
  });

  it('prevents duplicate edges on matching handles', () => {
    const result = validateConnection(
      {
        source: 'start-1',
        target: 'proc-1',
        sourceHandle: 'bottom',
        targetHandle: 'top',
      },
      nodes,
      [existingEdge]
    );
    assert.equal(result.valid, false);
    assert.match(result.reason ?? '', /already exists/i);
  });

  it('prevents invalid Start/End/Note connections', () => {
    assert.equal(
      validateConnection(
        { source: 'end-1', target: 'proc-1', sourceHandle: null, targetHandle: null },
        nodes,
        []
      ).valid,
      false
    );
    assert.equal(
      validateConnection(
        { source: 'proc-1', target: 'start-1', sourceHandle: null, targetHandle: null },
        nodes,
        []
      ).valid,
      false
    );
    assert.equal(
      validateConnection(
        { source: 'proc-1', target: 'note-1', sourceHandle: null, targetHandle: null },
        nodes,
        []
      ).valid,
      false
    );
  });

  it('creates valid edges and supports label, style, and animation updates', () => {
    const created = createEdgeFromConnection(
      {
        source: 'dec-1',
        target: 'end-1',
        sourceHandle: 'bottom',
        targetHandle: 'top',
      },
      nodes,
      [existingEdge],
      'smoothstep'
    );
    assert.ok(created.addedEdge);
    assert.equal(created.edges.length, 2);
    assert.equal(created.addedEdge.selected, true);

    const updated = updateEdgeInGraph(created.edges, created.addedEdge.id, {
      label: 'Yes',
      type: 'default',
      animated: true,
    });
    assert.equal(updated.changed, true);
    const edge = updated.edges.find((item) => item.id === created.addedEdge!.id)!;
    assert.equal(edge.label, 'Yes');
    assert.equal(edge.type, 'default');
    assert.equal(edge.animated, true);

    const noOp = updateEdgeInGraph(updated.edges, edge.id, {
      label: 'Yes',
      type: 'default',
      animated: true,
    });
    assert.equal(noOp.changed, false);
  });
});

describe('Position change detection', () => {
  it('detects when nodes moved versus clicked without moving', () => {
    const a = [createNode('process', { x: 100, y: 200 }, { id: 'p1' })];
    const same = [createNode('process', { x: 100.2, y: 199.8 }, { id: 'p1' })];
    const moved = [createNode('process', { x: 145, y: 200 }, { id: 'p1' })];

    assert.equal(haveNodePositionsChanged(a, same), false);
    assert.equal(haveNodePositionsChanged(a, moved), true);
  });
});
