import { supabase } from '@/lib/supabase';

export interface UserProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface ProfileRow {
  id: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const profileService = {
  async fetchProfile(userId: string): Promise<ProfileResult<UserProfile | null>> {
    if (!supabase) {
      return { ok: false, error: 'Supabase is not configured.' };
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      return { ok: false, error: 'Could not load user profile.' };
    }

    if (!data) {
      return { ok: true, data: null };
    }

    return { ok: true, data: mapProfileRow(data as ProfileRow) };
  },

  async updateDisplayName(
    userId: string,
    displayName: string
  ): Promise<ProfileResult<UserProfile>> {
    if (!supabase) {
      return { ok: false, error: 'Supabase is not configured.' };
    }

    const trimmed = displayName.trim();
    if (!trimmed) {
      return { ok: false, error: 'Display name cannot be empty.' };
    }
    if (trimmed.length > 120) {
      return {
        ok: false,
        error: 'Display name must be 120 characters or fewer.',
      };
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: trimmed })
      .eq('id', userId)
      .select('id, display_name, avatar_url, created_at, updated_at')
      .single();

    if (error || !data) {
      return { ok: false, error: 'Could not update display name.' };
    }

    return { ok: true, data: mapProfileRow(data as ProfileRow) };
  },
};
