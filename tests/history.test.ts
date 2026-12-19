import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNode, MAX_HISTORY_LENGTH } from '../src/utils/flowGraph.ts';
import { applyRedo, applyUndo, recordHistory } from '../src/utils/history.ts';
import type { FlowEdge, FlowNode } from '../src/types/flow.ts';

describe('Bounded Undo/Redo history engine', () => {
  it('records snapshots, undoes, and redoes cleanly without mutating history', () => {
    const nodeA = createNode('start', { x: 0, y: 0 }, { id: 'n1', label: 'Start' });
    const nodeB = createNode('process', { x: 100, y: 0 }, { id: 'n2', label: 'Step' });
    const edge: FlowEdge = { id: 'e1', source: 'n1', target: 'n2' };

    let history = { past: [] as ReturnType<typeof recordHistory>['past'], future: [] as ReturnType<typeof recordHistory>['future'] };
    let nodes: FlowNode[] = [nodeA];
    let edges: FlowEdge[] = [];

    // Mutation 1: add nodeB and edge
    history = recordHistory(history, nodes, edges);
    nodes = [nodeA, nodeB];
    edges = [edge];

    // Undo restores state before Mutation 1
    const undone = applyUndo(history, nodes, edges);
    assert.equal(undone.changed, true);
    assert.equal(undone.nodes.length, 1);
    assert.equal(undone.edges.length, 0);
    assert.equal(undone.history.past.length, 0);
    assert.equal(undone.history.future.length, 1);

    // Mutating returned array does not corrupt future snapshot
    undone.nodes[0].data.label = 'Mutated';

    // Redo restores state after Mutation 1
    const redone = applyRedo(undone.history, undone.nodes, undone.edges);
    assert.equal(redone.changed, true);
    assert.equal(redone.nodes.length, 2);
    assert.equal(redone.edges.length, 1);
    assert.equal(redone.nodes[0].data.label, 'Start');
    assert.equal(redone.history.past.length, 1);
    assert.equal(redone.history.future.length, 0);
  });

  it('clears redo history when a new mutation occurs after undo', () => {
    let history = { past: [] as ReturnType<typeof recordHistory>['past'], future: [] as ReturnType<typeof recordHistory>['future'] };
    let nodes: FlowNode[] = [createNode('start', { x: 0, y: 0 }, { id: 'n1' })];
    const edges: FlowEdge[] = [];

    history = recordHistory(history, nodes, edges);
    nodes = [...nodes, createNode('process', { x: 50, y: 50 }, { id: 'n2' })];

    const undone = applyUndo(history, nodes, edges);
    assert.equal(undone.history.future.length, 1);

    const afterNewEdit = recordHistory(undone.history, undone.nodes, undone.edges);
    assert.equal(afterNewEdit.future.length, 0);
    assert.equal(afterNewEdit.past.length, 1);
  });

  it('caps history length at MAX_HISTORY_LENGTH (50)', () => {
    let history = { past: [] as ReturnType<typeof recordHistory>['past'], future: [] as ReturnType<typeof recordHistory>['future'] };
    for (let i = 0; i < MAX_HISTORY_LENGTH + 15; i += 1) {
      const nodes = [createNode('process', { x: i * 10, y: 0 }, { id: `n-${i}` })];
      history = recordHistory(history, nodes, []);
    }

    assert.equal(history.past.length, MAX_HISTORY_LENGTH);
    // Oldest entries (0..14) were evicted; earliest retained is index 15
    assert.equal(history.past[0].nodes[0].id, 'n-15');
    assert.equal(history.past[history.past.length - 1].nodes[0].id, `n-${MAX_HISTORY_LENGTH + 14}`);
  });

  it('returns changed: false when undoing or redoing with empty stacks', () => {
    const empty = { past: [], future: [] };
    const nodes = [createNode('start', { x: 0, y: 0 }, { id: 's1' })];

    assert.equal(applyUndo(empty, nodes, []).changed, false);
    assert.equal(applyRedo(empty, nodes, []).changed, false);
  });
});
