import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  processAuthCallback,
  resetAuthCallbackCache,
  type CallbackSessionLike,
} from '../src/utils/authCallback.ts';

const mockSession: CallbackSessionLike = { user: { id: 'user-123' } };

describe('PKCE OAuth callback processor', () => {
  beforeEach(() => {
    resetAuthCallbackCache();
  });

  it('exchanges a valid authorization code once and authenticates the user', async () => {
    let exchangeCalls = 0;

    const outcome = await processAuthCallback({
      code: 'pkce-code-1',
      urlError: null,
      isConfigured: true,
      getSession: async () => ({ ok: true, data: null }),
      exchangeCodeForSession: async (code) => {
        exchangeCalls += 1;
        assert.equal(code, 'pkce-code-1');
        return { ok: true, data: mockSession };
      },
    });

    assert.equal(exchangeCalls, 1);
    assert.deepEqual(outcome, {
      status: 'authenticated',
      session: mockSession,
      exchanged: true,
    });
  });

  it('deduplicates concurrent and sequential calls for the same code (React StrictMode)', async () => {
    let exchangeCalls = 0;
    let resolveExchange!: () => void;

    const gate = new Promise<void>((resolve) => {
      resolveExchange = resolve;
    });

    const runCall = () =>
      processAuthCallback({
        code: 'strict-mode-code',
        urlError: null,
        isConfigured: true,
        getSession: async () => ({ ok: true, data: null }),
        exchangeCodeForSession: async () => {
          exchangeCalls += 1;
          await gate;
          return { ok: true, data: mockSession };
        },
      });

    // Simulate React StrictMode double-mount firing concurrently
    const p1 = runCall();
    const p2 = runCall();
    resolveExchange();

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(exchangeCalls, 1, 'Expected a single exchange for concurrent StrictMode calls');
    assert.deepEqual(r1, r2);
    assert.equal(r1.status, 'authenticated');

    // Simulate a later remount with the exact same URL code
    const r3 = await runCall();
    assert.equal(exchangeCalls, 1, 'Expected cached result on subsequent remount');
    assert.deepEqual(r3, r1);
  });

  it('uses an existing valid session without calling exchangeCodeForSession', async () => {
    let exchangeCalls = 0;

    const outcome = await processAuthCallback({
      code: 'already-consumed-code',
      urlError: null,
      isConfigured: true,
      getSession: async () => ({ ok: true, data: mockSession }),
      exchangeCodeForSession: async () => {
        exchangeCalls += 1;
        return { ok: false, error: 'PKCE code verifier not found in storage.' };
      },
    });

    assert.equal(exchangeCalls, 0);
    assert.deepEqual(outcome, {
      status: 'authenticated',
      session: mockSession,
      exchanged: false,
    });
  });

  it('returns an actionable error for expired or invalid authorization codes', async () => {
    const outcome = await processAuthCallback({
      code: 'expired-code',
      urlError: null,
      isConfigured: true,
      getSession: async () => ({ ok: true, data: null }),
      exchangeCodeForSession: async () => ({
        ok: false,
        error:
          'Your sign-in link expired or was opened in a different browser session. Please try signing in again from this tab.',
      }),
    });

    assert.equal(outcome.status, 'error');
    if (outcome.status === 'error') {
      assert.match(outcome.error, /expired/i);
    }
  });

  it('handles OAuth URL error parameters immediately without exchanging', async () => {
    let sessionCalls = 0;
    let exchangeCalls = 0;

    const outcome = await processAuthCallback({
      code: 'some-code',
      urlError: 'Access was denied by the user.',
      isConfigured: true,
      getSession: async () => {
        sessionCalls += 1;
        return { ok: true, data: null };
      },
      exchangeCodeForSession: async () => {
        exchangeCalls += 1;
        return { ok: true, data: mockSession };
      },
    });

    assert.equal(sessionCalls, 0);
    assert.equal(exchangeCalls, 0);
    assert.deepEqual(outcome, {
      status: 'error',
      error: 'Access was denied by the user.',
    });
  });

  it('fails gracefully when neither a session nor an authorization code is present', async () => {
    const outcome = await processAuthCallback({
      code: null,
      urlError: null,
      isConfigured: true,
      getSession: async () => ({ ok: true, data: null }),
      exchangeCodeForSession: async () => ({ ok: true, data: mockSession }),
    });

    assert.equal(outcome.status, 'error');
    if (outcome.status === 'error') {
      assert.match(outcome.error, /expired/i);
    }
  });

  it('fails gracefully when Supabase is not configured', async () => {
    const outcome = await processAuthCallback({
      code: 'code-123',
      urlError: null,
      isConfigured: false,
      getSession: async () => ({ ok: true, data: null }),
      exchangeCodeForSession: async () => ({ ok: true, data: mockSession }),
    });

    assert.equal(outcome.status, 'error');
    if (outcome.status === 'error') {
      assert.match(outcome.error, /not configured/i);
    }
  });
});
