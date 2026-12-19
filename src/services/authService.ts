import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface AuthActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

const NOT_CONFIGURED_ERROR =
  'Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your .env file, or continue in Guest Mode (/demo).';

function mapAuthError(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Authentication failed. Please try again.';
  }

  const msg = error.message.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the verification link.';
  }
  if (msg.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('password should be at least')) {
    return 'Password must be at least 8 characters long.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (msg.includes('session missing') || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.';
  }
  if (
    msg.includes('code verifier') ||
    msg.includes('bad_code_verifier') ||
    msg.includes('invalid_grant') ||
    msg.includes('code expired')
  ) {
    return 'Your sign-in link expired or was opened in a different browser session. Please try signing in again from this tab.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'Google sign-in is not enabled yet in your Supabase project settings.';
  }
  return error.message;
}

function getRedirectUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export const authService = {
  isConfigured(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async getSession(): Promise<AuthActionResult<Session | null>> {
    if (!supabase) return { ok: true, data: null };
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      return { ok: false, error: mapAuthError(error) };
    }
    return { ok: true, data: data.session };
  },

  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: Session | null) => void
  ): () => void {
    if (!supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange(callback);
    return () => {
      data.subscription.unsubscribe();
    };
  },

  async registerWithEmail(
    email: string,
    password: string,
    displayName?: string
  ): Promise<AuthActionResult<{ user: User | null; needsVerification: boolean }>> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: getRedirectUrl('/auth/callback'),
        data: {
          display_name: displayName?.trim() || email.split('@')[0],
        },
      },
    });

    if (error) return { ok: false, error: mapAuthError(error) };

    const needsVerification = Boolean(data.user && !data.session);
    return {
      ok: true,
      data: { user: data.user, needsVerification },
    };
  },

  async loginWithEmail(
    email: string,
    password: string
  ): Promise<AuthActionResult<Session>> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.session) {
      return {
        ok: false,
        error: error ? mapAuthError(error) : 'Could not establish session.',
      };
    }

    return { ok: true, data: data.session };
  },

  async loginWithGoogle(): Promise<AuthActionResult> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getRedirectUrl('/auth/callback'),
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  },

  async sendPasswordResetEmail(email: string): Promise<AuthActionResult> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: getRedirectUrl('/reset-password'),
      }
    );

    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  },

  async updatePassword(newPassword: string): Promise<AuthActionResult> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  },

  async exchangeCodeForSession(code: string): Promise<AuthActionResult<Session | null>> {
    if (!supabase) return { ok: false, error: NOT_CONFIGURED_ERROR };

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true, data: data.session };
  },

  async logout(): Promise<AuthActionResult> {
    if (!supabase) return { ok: true };

    const { error } = await supabase.auth.signOut();
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  },
};
