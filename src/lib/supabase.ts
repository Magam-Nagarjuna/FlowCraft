import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

/**
 * True only when both public Supabase environment variables are configured.
 * Guest mode (/demo) and the landing page (/) work fully even when false.
 */
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);

const GLOBAL_CLIENT_KEY = '__flowcraftSupabaseClient__';

type GlobalWithSupabase = typeof globalThis & {
  [GLOBAL_CLIENT_KEY]?: SupabaseClient;
};

function getOrCreateSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;

  const globalScope = globalThis as GlobalWithSupabase;
  if (globalScope[GLOBAL_CLIENT_KEY]) {
    return globalScope[GLOBAL_CLIENT_KEY];
  }

  const client = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Disabled intentionally so AuthCallbackPage / ResetPasswordPage are the
      // single owner of PKCE authorization code exchange (prevents duplicate
      // exchange races that delete the code verifier before manual exchange runs).
      detectSessionInUrl: false,
      flowType: 'pkce',
      storage:
        typeof window !== 'undefined' ? window.localStorage : undefined,
      storageKey: 'flowcraft-supabase-auth',
    },
  });

  globalScope[GLOBAL_CLIENT_KEY] = client;
  return client;
}

/**
 * Single shared Supabase client instance across the entire application
 * (preserved across React StrictMode double-mounts and Vite HMR reloads).
 * Uses public anon/publishable credentials only — never a service-role key.
 */
export const supabase: SupabaseClient | null = getOrCreateSupabaseClient();
