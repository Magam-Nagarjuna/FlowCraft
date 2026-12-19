import type { FlowEdge, FlowNode } from '../types/flow.ts';
import type { ValidationIssue } from '../types/workflow.ts';

/**
 * Performs lightweight, non-blocking workflow validation.
 * Cycles are intentionally NOT flagged as errors because legitimate flows contain loops.
 */
export function validateWorkflowGraph(
  nodes: FlowNode[],
  edges: FlowEdge[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (nodes.length === 0 && edges.length === 0) {
    return issues;
  }

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const startNodes = nodes.filter((node) => node.data.nodeType === 'start');
  const endNodes = nodes.filter((node) => node.data.nodeType === 'end');

  // 1. Check for invalid edge references
  const brokenEdgeIds: string[] = [];
  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) {
      brokenEdgeIds.push(edge.id);
    }
  }
  if (brokenEdgeIds.length > 0) {
    issues.push({
      id: 'invalid-edge-refs',
      severity: 'error',
      code: 'invalid-edge-ref',
      message: `${brokenEdgeIds.length} connection${brokenEdgeIds.length === 1 ? '' : 's'} reference missing nodes.`,
      edgeIds: brokenEdgeIds,
    });
  }

  // 2. Check Start / End presence
  if (startNodes.length === 0) {
    issues.push({
      id: 'missing-start',
      severity: 'warning',
      code: 'missing-start',
      message: 'Add a Start node to define where this workflow begins.',
    });
  }

  if (endNodes.length === 0) {
    issues.push({
      id: 'missing-end',
      severity: 'warning',
      code: 'missing-end',
      message: 'Add an End node to mark where this workflow finishes.',
    });
  }

  // Build adjacency & degree tables from valid edges only
  const outgoing = new Map<string, string[]>();
  const incomingCount = new Map<string, number>();

  for (const node of nodes) {
    outgoing.set(node.id, []);
    incomingCount.set(node.id, 0);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    outgoing.get(edge.source)!.push(edge.target);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
  }

  // 3. Disconnected nodes (excluding Text Notes)
  for (const node of nodes) {
    if (node.data.nodeType === 'note') continue;
    const outDeg = outgoing.get(node.id)?.length ?? 0;
    const inDeg = incomingCount.get(node.id) ?? 0;
    if (inDeg === 0 && outDeg === 0) {
      issues.push({
        id: `disconnected-${node.id}`,
        severity: 'warning',
        code: 'disconnected-node',
        message: `"${node.data.label}" is not connected to any other node.`,
        nodeIds: [node.id],
      });
    }
  }

  // 4. Unreachable nodes (BFS from all Start nodes; handles cycles safely)
  if (startNodes.length > 0) {
    const visited = new Set<string>();
    const queue = startNodes.map((node) => node.id);
    for (const id of queue) visited.add(id);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const next of outgoing.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    for (const node of nodes) {
      if (node.data.nodeType === 'note' || node.data.nodeType === 'start') {
        continue;
      }
      const inDeg = incomingCount.get(node.id) ?? 0;
      const outDeg = outgoing.get(node.id)?.length ?? 0;
      // Skip completely disconnected nodes (already reported above)
      if (inDeg === 0 && outDeg === 0) continue;
      if (!visited.has(node.id)) {
        issues.push({
          id: `unreachable-${node.id}`,
          severity: 'warning',
          code: 'unreachable-node',
          message: `"${node.data.label}" cannot be reached from any Start node.`,
          nodeIds: [node.id],
        });
      }
    }
  }

  // 5. Decision nodes with fewer than 2 outgoing branches
  for (const node of nodes) {
    if (node.data.nodeType !== 'decision') continue;
    const branchCount = outgoing.get(node.id)?.length ?? 0;
    if (branchCount < 2) {
      issues.push({
        id: `decision-${node.id}`,
        severity: 'warning',
        code: 'decision-branches',
        message: `Decision "${node.data.label}" has only ${branchCount} outgoing branch${branchCount === 1 ? '' : 'es'} (expected 2+).`,
        nodeIds: [node.id],
      });
    }
  }

  return issues;
}
