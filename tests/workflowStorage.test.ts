import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNode } from '../src/utils/flowGraph.ts';
import { createWorkflowRecord } from '../src/utils/workflowSchema.ts';
import {
  CORRUPTED_BACKUP_KEY,
  loadWorkflowLibrary,
  saveWorkflowLibrary,
  WORKFLOW_LIBRARY_KEY,
  type StorageLike,
} from '../src/utils/workflowStorage.ts';
import { WORKFLOW_SCHEMA_VERSION } from '../src/types/workflow.ts';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe('Workflow localStorage persistence and recovery', () => {
  it('saves and loads a versioned workflow library cleanly', () => {
    const storage = createMemoryStorage();
    const wf = createWorkflowRecord(
      'Saved Flow',
      [createNode('start', { x: 10, y: 20 }, { id: 's1' })],
      []
    );

    const saveResult = saveWorkflowLibrary(
      {
        schemaVersion: WORKFLOW_SCHEMA_VERSION,
        activeWorkflowId: wf.id,
        workflows: [wf],
      },
      storage
    );
    assert.equal(saveResult.ok, true);

    const loaded = loadWorkflowLibrary(storage);
    assert.equal(loaded.status, 'ok');
    if (loaded.status !== 'ok') return;
    assert.equal(loaded.library.activeWorkflowId, wf.id);
    assert.equal(loaded.library.workflows.length, 1);
    assert.equal(loaded.library.workflows[0].name, 'Saved Flow');
  });

  it('preserves corrupted JSON backup without silently overwriting', () => {
    const storage = createMemoryStorage();
    const rawCorrupted = '{"schemaVersion":1,"workflows":[BROKEN';
    storage.setItem(WORKFLOW_LIBRARY_KEY, rawCorrupted);

    const loaded = loadWorkflowLibrary(storage);
    assert.equal(loaded.status, 'corrupted');
    assert.equal(storage.getItem(CORRUPTED_BACKUP_KEY), rawCorrupted);
    assert.equal(storage.getItem(WORKFLOW_LIBRARY_KEY), rawCorrupted);
  });

  it('detects incompatible schema version and preserves backup', () => {
    const storage = createMemoryStorage();
    const legacyPayload = JSON.stringify({ schemaVersion: 0, workflows: [] });
    storage.setItem(WORKFLOW_LIBRARY_KEY, legacyPayload);

    const loaded = loadWorkflowLibrary(storage);
    assert.equal(loaded.status, 'corrupted');
    assert.equal(storage.getItem(CORRUPTED_BACKUP_KEY), legacyPayload);
  });

  it('handles quota exceeded errors gracefully', () => {
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
      removeItem: () => {},
    };

    const wf = createWorkflowRecord('Big Flow', [], []);
    const result = saveWorkflowLibrary(
      {
        schemaVersion: WORKFLOW_SCHEMA_VERSION,
        activeWorkflowId: wf.id,
        workflows: [wf],
      },
      quotaStorage
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, 'quota');
      assert.match(result.message, /quota/i);
    }
  });
});
