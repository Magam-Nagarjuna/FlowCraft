import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WORKFLOW_TEMPLATES } from '../src/data/templates.ts';
import { createNode } from '../src/utils/flowGraph.ts';
import { renderWorkflowSvg } from '../src/utils/svgRenderer.ts';
import type { FlowEdge } from '../src/types/flow.ts';

const authTemplate = WORKFLOW_TEMPLATES.find(
  (item) => item.id === 'tpl-user-auth'
)!;

describe('Standalone SVG Export Renderer', () => {
  it('renders all User Authentication Flow nodes, edges, arrowheads, and labels without CSS variables', () => {
    const result = renderWorkflowSvg({
      nodes: authTemplate.nodes,
      edges: authTemplate.edges,
      background: 'light',
      theme: 'dark', // Deliberately opposite editor theme!
      title: authTemplate.name,
    });

    assert.ok(result.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(result.svg.includes('<marker id="fc-arrow"'));
    assert.ok(!result.svg.includes('var(--'), 'SVG must not contain unresolved CSS variables');
    assert.ok(!result.svg.includes('foreignObject'), 'SVG must be pure vector, not foreignObject');

    // Every node and edge must appear
    for (const node of authTemplate.nodes) {
      assert.ok(
        result.svg.includes(`id="node-${node.id}"`),
        `Missing node ${node.id}`
      );
    }
    for (const edge of authTemplate.edges) {
      assert.ok(
        result.svg.includes(`id="edge-${edge.id}"`),
        `Missing edge ${edge.id}`
      );
    }

    const markerRefs = result.svg.match(/marker-end="url\(#fc-arrow\)"/g) ?? [];
    assert.equal(markerRefs.length, authTemplate.edges.length);

    // Decision branch labels exist with explicit light background pills (no black fallback)
    assert.ok(result.svg.includes('>Yes<'));
    assert.ok(result.svg.includes('>No<'));
    assert.ok(result.svg.includes('>Verified<'));
    assert.ok(result.svg.includes('fill="#ffffff" stroke="#cbd5e1"'));
    // Explicit light theme applied even when editor is dark
    assert.ok(result.svg.includes('fill="#0f172a"'));
    assert.ok(result.svg.includes(`width="${result.width}" height="${result.height}" fill="#ffffff"`));
  });

  it('applies full dark theme colors even when editor is in light mode', () => {
    const result = renderWorkflowSvg({
      nodes: authTemplate.nodes,
      edges: authTemplate.edges,
      background: 'dark',
      theme: 'light',
      title: authTemplate.name,
    });

    assert.equal(result.resolvedTheme, 'dark');
    assert.equal(result.isTransparent, false);
    assert.ok(result.svg.includes(`width="${result.width}" height="${result.height}" fill="#0b0e14"`));
    assert.ok(result.svg.includes('fill="#151a24"'));
    assert.ok(result.svg.includes('fill="#f8fafc"'));
    assert.ok(result.svg.includes('stroke="#94a3b8"'));
    assert.ok(result.svg.includes('fill="#1e293b" stroke="#475569"'));
    assert.ok(!result.svg.includes('var(--'));
  });

  it('omits outer background rectangle for genuine alpha transparency', () => {
    const result = renderWorkflowSvg({
      nodes: authTemplate.nodes,
      edges: authTemplate.edges,
      background: 'transparent',
      theme: 'light',
      title: authTemplate.name,
    });

    assert.equal(result.isTransparent, true);
    assert.ok(
      !result.svg.includes(`<rect width="${result.width}" height="${result.height}"`),
      'Transparent SVG must not include an outer background rect'
    );
    assert.ok(!result.svg.includes('var(--'));
    assert.ok(!result.svg.includes('drop-shadow'));
  });

  it('renders straight, smoothstep, bezier, and static dashed animated edges', () => {
    const nodes = [
      createNode('start', { x: 0, y: 0 }, { id: 'a', label: 'Start' }),
      createNode('process', { x: 260, y: 0 }, { id: 'b', label: 'Middle' }),
      createNode('process', { x: 520, y: 0 }, { id: 'c', label: 'Next' }),
      createNode('end', { x: 780, y: 0 }, { id: 'd', label: 'Done' }),
    ];
    const edges: FlowEdge[] = [
      { id: 'e-smooth', source: 'a', target: 'b', type: 'smoothstep' },
      { id: 'e-straight', source: 'b', target: 'c', type: 'straight', animated: true },
      { id: 'e-bezier', source: 'c', target: 'd', type: 'default' },
    ];

    const result = renderWorkflowSvg({
      nodes,
      edges,
      background: 'light',
      theme: 'light',
    });

    assert.ok(result.svg.includes('id="edge-e-smooth"'));
    assert.ok(result.svg.includes('id="edge-e-straight"'));
    assert.ok(result.svg.includes('stroke-dasharray="7 5"'));
    assert.ok(result.svg.includes('id="edge-e-bezier"'));
    assert.ok(!result.svg.includes('animation:'));
  });

  it('wraps long node labels and descriptions completely without ellipsis truncation', () => {
    const longLabel = 'Very Long Payment Authorization & Fraud Verification Step';
    const longDesc =
      'Performs risk scoring, checks velocity limits, validates CVV/AVS codes, and records audit trails without clipping.';
    const nodes = [
      createNode('process', { x: 0, y: 0 }, { id: 'p1', label: longLabel, description: longDesc }),
      createNode('decision', { x: 380, y: 0 }, { id: 'd1', label: 'Score >= 700 & Verified?' }),
    ];

    const result = renderWorkflowSvg({
      nodes,
      edges: [],
      background: 'light',
      theme: 'light',
    });

    assert.ok(!result.svg.includes('...'), 'Exported SVG must never truncate with ellipsis');
    assert.ok(result.svg.includes('Verification'));
    assert.ok(result.svg.includes('trails'));
    assert.ok(result.svg.includes('&amp;'));
    assert.ok(result.svg.includes('&gt;='));
  });
});
