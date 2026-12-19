export interface CallbackSessionLike {
  user?: { id?: string } | null;
}

export interface CallbackAuthResult<TData> {
  ok: boolean;
  data?: TData;
  error?: string;
}

export interface ProcessAuthCallbackParams<TSession extends CallbackSessionLike> {
  code: string | null;
  urlError: string | null;
  isConfigured: boolean;
  getSession: () => Promise<CallbackAuthResult<TSession | null>>;
  exchangeCodeForSession: (
    code: string
  ) => Promise<CallbackAuthResult<TSession | null>>;
}

export type ProcessAuthCallbackOutcome<TSession extends CallbackSessionLike> =
  | { status: 'authenticated'; session: TSession; exchanged: boolean }
  | { status: 'error'; error: string };

const inFlightExchanges = new Map<string, Promise<unknown>>();
const completedExchanges = new Map<string, unknown>();

/**
 * Clears internal deduplication caches (intended for automated tests only).
 */
export function resetAuthCallbackCache(): void {
  inFlightExchanges.clear();
  completedExchanges.clear();
}

/**
 * Single-owner PKCE callback processor.
 * Guarantees that for any given authorization code:
 * 1. An existing valid session is checked FIRST (avoiding unnecessary exchanges).
 * 2. Concurrent calls (React StrictMode, remounts, double renders) share a single promise.
 * 3. A completed code is never exchanged a second time.
 */
export async function processAuthCallback<TSession extends CallbackSessionLike>(
  params: ProcessAuthCallbackParams<TSession>
): Promise<ProcessAuthCallbackOutcome<TSession>> {
  const { code, urlError, isConfigured, getSession, exchangeCodeForSession } =
    params;

  if (urlError) {
    return { status: 'error', error: urlError };
  }

  if (!isConfigured) {
    return {
      status: 'error',
      error:
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, or continue in Guest Mode.',
    };
  }

  const trimmedCode = code?.trim() || null;

  // Deduplicate concurrent executions for the exact same authorization code
  if (trimmedCode) {
    const cached = completedExchanges.get(trimmedCode) as
      | ProcessAuthCallbackOutcome<TSession>
      | undefined;
    if (cached) {
      return cached;
    }

    const existingPromise = inFlightExchanges.get(trimmedCode) as
      | Promise<ProcessAuthCallbackOutcome<TSession>>
      | undefined;
    if (existingPromise) {
      return existingPromise;
    }
  }

  const run = async (): Promise<ProcessAuthCallbackOutcome<TSession>> => {
    // 1. Always check for an existing valid session BEFORE exchanging a code
    const sessionCheck = await getSession();
    if (sessionCheck.ok && sessionCheck.data) {
      return {
        status: 'authenticated',
        session: sessionCheck.data,
        exchanged: false,
      };
    }

    // 2. If there is no authorization code and no session, the link is expired/invalid
    if (!trimmedCode) {
      return {
        status: 'error',
        error:
          'Your verification or sign-in link has expired. Please try signing in again.',
      };
    }

    // 3. Exchange single-use PKCE authorization code exactly once
    const exchanged = await exchangeCodeForSession(trimmedCode);
    if (!exchanged.ok || !exchanged.data) {
      return {
        status: 'error',
        error:
          exchanged.error ??
          'Your sign-in link is invalid or has expired. Please try again.',
      };
    }

    return {
      status: 'authenticated',
      session: exchanged.data,
      exchanged: true,
    };
  };

  if (!trimmedCode) {
    return run();
  }

  const promise = run()
    .then((outcome) => {
      // Cache completed outcomes per code so React StrictMode remounts do not
      // trigger a duplicate exchange with a consumed code verifier.
      completedExchanges.set(trimmedCode, outcome);
      return outcome;
    })
    .finally(() => {
      inFlightExchanges.delete(trimmedCode);
    });

  inFlightExchanges.set(trimmedCode, promise);
  return promise;
}
