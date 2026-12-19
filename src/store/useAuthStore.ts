import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { authService } from '@/services/authService';
import { profileService, type UserProfile } from '@/services/profileService';
import { useCloudWorkflowStore } from '@/store/useCloudWorkflowStore';

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  isPasswordRecovery: boolean;

  initialize: () => Promise<() => void>;
  setSession: (session: Session | null) => void;
  fetchProfile: (userId?: string) => Promise<void>;
  updateDisplayName: (
    displayName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  clearError: () => void;
  setPasswordRecovery: (value: boolean) => void;

  loginWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ ok: boolean; needsVerification?: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  resetPassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<{ ok: boolean; error?: string }>;
}

let activeUnsubscribe: (() => void) | null = null;
let initializingPromise: Promise<void> | null = null;
let listenerRefCount = 0;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  profile: null,
  profileLoading: false,
  initialized: false,
  loading: false,
  error: null,
  isConfigured: authService.isConfigured(),
  isPasswordRecovery: false,

  initialize: async () => {
    listenerRefCount += 1;
    let released = false;

    const release = () => {
      if (released) return;
      released = true;
      listenerRefCount = Math.max(0, listenerRefCount - 1);
      if (listenerRefCount === 0 && activeUnsubscribe) {
        activeUnsubscribe();
        activeUnsubscribe = null;
      }
    };

    if (!authService.isConfigured()) {
      set({
        user: null,
        session: null,
        profile: null,
        initialized: true,
        loading: false,
        isConfigured: false,
      });
      return release;
    }

    if (activeUnsubscribe) {
      return release;
    }

    if (!initializingPromise) {
      initializingPromise = (async () => {
        const sessionResult = await authService.getSession();
        if (sessionResult.ok) {
          const nextUser = sessionResult.data?.user ?? null;
          set({
            session: sessionResult.data ?? null,
            user: nextUser,
            initialized: true,
            error: null,
          });
          if (nextUser) {
            void get().fetchProfile(nextUser.id);
          }
        } else {
          set({
            session: null,
            user: null,
            profile: null,
            initialized: true,
            error: sessionResult.error ?? null,
          });
        }

        if (!activeUnsubscribe && listenerRefCount > 0) {
          activeUnsubscribe = authService.onAuthStateChange((event, session) => {
            const prevUserId = get().user?.id ?? null;
            const nextUserId = session?.user?.id ?? null;

            // Isolate accounts strictly whenever the signed-in user changes or logs out
            if (prevUserId && prevUserId !== nextUserId) {
              useCloudWorkflowStore.getState().reset();
            }

            if (event === 'PASSWORD_RECOVERY') {
              set({
                session,
                user: session?.user ?? null,
                isPasswordRecovery: true,
                initialized: true,
              });
              return;
            }

            set({
              session,
              user: session?.user ?? null,
              initialized: true,
              ...(event === 'SIGNED_OUT'
                ? { profile: null, isPasswordRecovery: false }
                : {}),
            });

            if (nextUserId && nextUserId !== prevUserId) {
              void get().fetchProfile(nextUserId);
            }
          });
        }
      })().finally(() => {
        initializingPromise = null;
      });
    }

    await initializingPromise;
    return release;
  },

  setSession: (session) => {
    const prevUserId = get().user?.id ?? null;
    const nextUserId = session?.user?.id ?? null;
    if (prevUserId && prevUserId !== nextUserId) {
      useCloudWorkflowStore.getState().reset();
    }
    set({
      session,
      user: session?.user ?? null,
      initialized: true,
      error: null,
      ...(nextUserId !== prevUserId ? { profile: null } : {}),
    });
    if (nextUserId && nextUserId !== prevUserId) {
      void get().fetchProfile(nextUserId);
    }
  },

  fetchProfile: async (explicitUserId) => {
    const userId = explicitUserId ?? get().user?.id;
    if (!userId || !authService.isConfigured()) return;

    set({ profileLoading: true });
    const result = await profileService.fetchProfile(userId);
    if (get().user?.id !== userId) {
      set({ profileLoading: false });
      return;
    }
    if (result.ok) {
      set({ profile: result.data ?? null, profileLoading: false });
    } else {
      set({ profileLoading: false });
    }
  },

  updateDisplayName: async (displayName) => {
    const userId = get().user?.id;
    if (!userId) {
      return { ok: false, error: 'You must be signed in to update your profile.' };
    }
    const result = await profileService.updateDisplayName(userId, displayName);
    if (!result.ok || !result.data) {
      return { ok: false, error: result.error ?? 'Could not update profile.' };
    }
    set({ profile: result.data });
    return { ok: true };
  },

  clearError: () => set({ error: null }),

  setPasswordRecovery: (value) => set({ isPasswordRecovery: value }),

  loginWithEmail: async (email, password) => {
    set({ loading: true, error: null });
    const result = await authService.loginWithEmail(email, password);
    if (!result.ok) {
      set({ loading: false, error: result.error ?? 'Sign in failed.' });
      return { ok: false, error: result.error };
    }
    const nextUser = result.data?.user ?? null;
    set({
      loading: false,
      session: result.data ?? null,
      user: nextUser,
      error: null,
    });
    if (nextUser) {
      void get().fetchProfile(nextUser.id);
    }
    return { ok: true };
  },

  registerWithEmail: async (email, password, displayName) => {
    set({ loading: true, error: null });
    const result = await authService.registerWithEmail(
      email,
      password,
      displayName
    );
    if (!result.ok) {
      set({ loading: false, error: result.error ?? 'Registration failed.' });
      return { ok: false, error: result.error };
    }
    set({ loading: false, error: null });
    return {
      ok: true,
      needsVerification: result.data?.needsVerification ?? true,
    };
  },

  loginWithGoogle: async () => {
    set({ loading: true, error: null });
    const result = await authService.loginWithGoogle();
    if (!result.ok) {
      set({ loading: false, error: result.error ?? 'Google sign-in failed.' });
      return { ok: false, error: result.error };
    }
    return { ok: true };
  },

  sendPasswordReset: async (email) => {
    set({ loading: true, error: null });
    const result = await authService.sendPasswordResetEmail(email);
    set({
      loading: false,
      error: result.ok ? null : (result.error ?? 'Could not send reset email.'),
    });
    return result;
  },

  resetPassword: async (newPassword) => {
    set({ loading: true, error: null });
    const result = await authService.updatePassword(newPassword);
    set({
      loading: false,
      error: result.ok ? null : (result.error ?? 'Could not update password.'),
      ...(result.ok ? { isPasswordRecovery: false } : {}),
    });
    return result;
  },

  logout: async () => {
    set({ loading: true, error: null });
    const result = await authService.logout();
    // Always wipe user-specific in-memory cloud data even if network signOut returns warning
    useCloudWorkflowStore.getState().reset();
    if (!result.ok) {
      set({
        loading: false,
        user: null,
        session: null,
        profile: null,
        isPasswordRecovery: false,
        error: result.error ?? 'Could not sign out.',
      });
      return result;
    }
    set({
      loading: false,
      user: null,
      session: null,
      profile: null,
      isPasswordRecovery: false,
      error: null,
    });
    return { ok: true };
  },
}));
