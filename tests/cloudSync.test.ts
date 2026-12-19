import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNode } from '../src/utils/flowGraph.ts';
import {
  filterPendingGuestImports,
  generateUuid,
  isLikelyNetworkError,
  isValidUuid,
  parseCloudWorkflowRow,
  readImportedGuestIds,
  SaveQueueCoordinator,
  toWorkflowWritePayload,
  writeImportedGuestIds,
  type CloudWorkflowRow,
} from '../src/utils/cloudSync.ts';
import { createWorkflowRecord } from '../src/utils/workflowSchema.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('Cloud workflow schema parsing, UUIDs, and guest import isolation', () => {
  it('generates and validates unique UUIDs', () => {
    const id1 = generateUuid();
    const id2 = generateUuid();
    assert.ok(isValidUuid(id1));
    assert.ok(isValidUuid(id2));
    assert.notEqual(id1, id2);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidUuid('wf-abc123'), false);
  });

  it('validates and sanitizes workflow rows retrieved from Supabase', () => {
    const start = createNode('start', { x: 10, y: 20 }, { id: 's1', label: 'Begin' });
    const row: CloudWorkflowRow = {
      id: generateUuid(),
      user_id: generateUuid(),
      name: '  Cloud Flow\u0000  ',
      description: 'Synced across devices',
      nodes: [start],
      edges: [],
      viewport: { x: 40, y: 20, zoom: 1.2 },
      schema_version: 1,
      created_at: '2026-12-19T12:00:00.000Z',
      updated_at: '2026-12-19T12:05:00.000Z',
    };

    const parsed = parseCloudWorkflowRow(row);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.workflow.name, 'Cloud Flow');
    assert.equal(parsed.workflow.userId, row.user_id);
    assert.equal(parsed.workflow.description, 'Synced across devices');
    assert.equal(parsed.workflow.nodes.length, 1);

    // Rejects invalid retrieved row with dangling edge
    const bad = parseCloudWorkflowRow({
      ...row,
      edges: [{ id: 'e1', source: 's1', target: 'missing' }],
    });
    assert.equal(bad.ok, false);
  });

  it('builds sanitized write payloads stripping temporary editor selection state', () => {
    const n1 = createNode('process', { x: 10.4, y: 20.6 }, { id: 'p1', selected: true });
    const payload = toWorkflowWritePayload({
      name: '   ',
      description: 'Notes',
      nodes: [n1],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 99 },
    });

    assert.equal(payload.name, 'Untitled Workflow');
    assert.equal(payload.schema_version, 1);
    assert.equal(payload.nodes[0].selected, undefined);
    assert.equal(payload.viewport.zoom, 2);
  });

  it('tracks imported guest workflows per user ID to prevent duplicate imports', () => {
    const storage = createMemoryStorage();
    const g1 = createWorkflowRecord('Guest 1', [], [], undefined, { id: 'wf-g1' });
    const g2 = createWorkflowRecord('Guest 2', [], [], undefined, { id: 'wf-g2' });

    const userA = 'user-a';
    const userB = 'user-b';

    writeImportedGuestIds(userA, new Set(['wf-g1']), storage);

    const pendingA = filterPendingGuestImports([g1, g2], readImportedGuestIds(userA, storage));
    assert.deepEqual(pendingA.map((w) => w.id), ['wf-g2']);

    // Separate user account stays completely isolated
    const pendingB = filterPendingGuestImports([g1, g2], readImportedGuestIds(userB, storage));
    assert.deepEqual(pendingB.map((w) => w.id), ['wf-g1', 'wf-g2']);
  });
});

describe('SaveQueueCoordinator (serialized autosave, retries, conflicts)', () => {
  it('prevents overlapping saves and drops stale revisions', async () => {
    let activeCalls = 0;
    let maxConcurrent = 0;
    const savedNames: string[] = [];
    const results: Array<{ ok: boolean; isLatest: boolean }> = [];

    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const coordinator = new SaveQueueCoordinator<
      { name: string },
      { ok: boolean; code?: string }
    >({
      maxRetries: 0,
      performSave: async (snapshot) => {
        activeCalls += 1;
        maxConcurrent = Math.max(maxConcurrent, activeCalls);
        savedNames.push(snapshot.name);
        if (snapshot.name === 'rev-1') {
          await firstGate;
        }
        activeCalls -= 1;
        return { ok: true };
      },
      onResult: (result, _rev, isLatest) => {
        results.push({ ok: result.ok, isLatest });
      },
    });

    // Queue rev 1 (in flight), then rev 2 and rev 3 while rev 1 is running
    const p1 = coordinator.enqueue({ revision: 1, snapshot: { name: 'rev-1' } });
    await coordinator.enqueue({ revision: 2, snapshot: { name: 'rev-2' } });
    await coordinator.enqueue({ revision: 3, snapshot: { name: 'rev-3' } });
    // Stale rev 2 arriving after rev 3 must be dropped
    await coordinator.enqueue({ revision: 2, snapshot: { name: 'stale-rev-2' } });

    releaseFirst();
    await p1;

    assert.equal(maxConcurrent, 1, 'Saves must never overlap');
    assert.deepEqual(savedNames, ['rev-1', 'rev-3']);
    assert.equal(results[0].isLatest, false);
    assert.equal(results[1].isLatest, true);
  });

  it('retries transient network failures and succeeds cleanly', async () => {
    let attempts = 0;
    let finalResult: { ok: boolean; code?: string } | null = null;

    const coordinator = new SaveQueueCoordinator<
      { name: string },
      { ok: boolean; code?: string }
    >({
      maxRetries: 2,
      retryDelayMs: 5,
      shouldRetry: (res) => !res.ok && res.code === 'network',
      performSave: async () => {
        attempts += 1;
        if (attempts < 3) {
          return { ok: false, code: 'network' };
        }
        return { ok: true };
      },
      onResult: (res) => {
        finalResult = res;
      },
    });

    await coordinator.enqueue({ revision: 1, snapshot: { name: 'retry-flow' } });

    assert.equal(attempts, 3);
    assert.deepEqual(finalResult, { ok: true });
    assert.equal(isLikelyNetworkError('TypeError: Failed to fetch'), true);
    assert.equal(isLikelyNetworkError('Permission denied'), false);
  });

  it('surfaces conflict errors immediately without retrying or silently overwriting', async () => {
    let attempts = 0;
    let recordedStatus: string | undefined;

    const coordinator = new SaveQueueCoordinator<
      { name: string },
      { ok: boolean; code?: string }
    >({
      maxRetries: 2,
      retryDelayMs: 5,
      shouldRetry: (res) => !res.ok && res.code === 'network',
      performSave: async () => {
        attempts += 1;
        return { ok: false, code: 'conflict' };
      },
      onResult: (res) => {
        recordedStatus = res.code;
      },
    });

    await coordinator.enqueue({ revision: 1, snapshot: { name: 'conflict-flow' } });

    assert.equal(attempts, 1, 'Conflicts must NOT retry blindly');
    assert.equal(recordedStatus, 'conflict');
  });
});
