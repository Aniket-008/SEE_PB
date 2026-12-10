import type { User } from '@supabase/supabase-js';
import type { DbProfile } from '../types/database';
import type { AppearanceTheme, UserSettings } from '../types/finance';
import { deriveNameFromUser } from '../utils/authService';
import { getSupabaseClient } from '../utils/supabase';
import {
  dbProfileToUserSettings,
  userSettingsToDbProfileUpdate,
} from '../utils/supabaseMappers';

async function requireSessionUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.user?.id) {
    throw new Error('Authentication session required.');
  }
  return session.user.id;
}

/**
 * Fetches the authenticated user's profile row from public.profiles.
 */
export async function fetchCurrentProfile(): Promise<DbProfile | null> {
  const supabase = getSupabaseClient();
  const userId = await requireSessionUserId();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load user profile: ${error.message}`);
  }

  return (data as DbProfile | null) ?? null;
}

/**
 * Ensures a profile record exists for the authenticated user and stays synchronized.
 */
export async function syncProfileWithAuthUser(
  authUser: User
): Promise<DbProfile | null> {
  const supabase = getSupabaseClient();
  const existing = await fetchCurrentProfile();
  if (existing) {
    return existing;
  }

  const fallbackName = deriveNameFromUser(authUser);
  const avatarUrl =
    typeof authUser.user_metadata?.avatar_url === 'string'
      ? authUser.user_metadata.avatar_url
      : null;

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: authUser.id,
        full_name: fallbackName,
        avatar_url: avatarUrl,
        currency_code: 'INR',
        monthly_budget: 25000,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to initialize profile: ${error.message}`);
  }

  return data as DbProfile;
}

export interface ProfilePreferencesUpdate {
  fullName?: string;
  monthlyBudget?: number;
  currencyCode?: string;
}

/**
 * Updates the authenticated user's profile fields (full_name, monthly_budget, currency_code).
 */
export async function updateCurrentProfile(
  updates: ProfilePreferencesUpdate
): Promise<DbProfile> {
  const supabase = getSupabaseClient();
  const userId = await requireSessionUserId();

  const payload: Record<string, string | number | null> = {
    ...userSettingsToDbProfileUpdate({
      displayName: updates.fullName,
      monthlyBudgetPreference: updates.monthlyBudget,
    }),
  };

  if (updates.currencyCode !== undefined) {
    payload.currency_code = updates.currencyCode;
  }

  if (updates.fullName !== undefined) {
    const trimmed = updates.fullName.trim();
    if (trimmed) {
      const { error: authErr } = await supabase.auth.updateUser({
        data: {
          full_name: trimmed,
          display_name: trimmed,
        },
      });
      if (authErr) {
        throw new Error(`Failed to update auth profile: ${authErr.message}`);
      }
    }
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to save profile preferences: ${error.message}`);
  }

  return data as DbProfile;
}

export function profileToUserSettings(
  profile: DbProfile | null,
  authUser: User,
  theme: AppearanceTheme
): UserSettings {
  return dbProfileToUserSettings(
    profile,
    authUser.email ?? '',
    deriveNameFromUser(authUser),
    theme
  );
}
