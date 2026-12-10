import type { Session, SupabaseClient, User } from '@supabase/supabase-js';

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  currency: string | null;
  monthlyBudgetPreference: number | null;
  theme: 'light' | 'dark' | null;
  nameColumn: 'display_name' | 'full_name' | 'name' | null;
}

export interface AuthActionResult {
  error: string | null;
  needsEmailVerification?: boolean;
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export function deriveNameFromUser(user: User | null): string {
  if (!user) return '';
  const meta = user.user_metadata ?? {};
  const fromMeta =
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    '';
  if (fromMeta) return fromMeta;
  if (user.email) {
    const local = user.email.split('@')[0]?.trim();
    if (local) return local;
  }
  return 'User';
}

export function mapProfileRow(
  row: Record<string, unknown>,
  authUser: User
): UserProfile {
  let nameColumn: UserProfile['nameColumn'] = null;
  let rawName = '';

  if ('full_name' in row) {
    nameColumn = 'full_name';
    if (typeof row.full_name === 'string') rawName = row.full_name.trim();
  } else if ('display_name' in row) {
    nameColumn = 'display_name';
    if (typeof row.display_name === 'string') rawName = row.display_name.trim();
  } else if ('name' in row) {
    nameColumn = 'name';
    if (typeof row.name === 'string') rawName = row.name.trim();
  }

  const email =
    (typeof row.email === 'string' && row.email.trim()) ||
    authUser.email ||
    '';

  const avatarUrl =
    typeof row.avatar_url === 'string' && row.avatar_url.trim()
      ? row.avatar_url.trim()
      : typeof authUser.user_metadata?.avatar_url === 'string'
      ? authUser.user_metadata.avatar_url
      : null;

  const rawCurrency =
    typeof row.currency_code === 'string'
      ? row.currency_code
      : typeof row.currency === 'string'
      ? row.currency
      : '';
  const currency = rawCurrency.trim() || null;

  const rawPref = row.monthly_budget ?? row.monthly_budget_preference;
  const parsedPref =
    typeof rawPref === 'number'
      ? rawPref
      : typeof rawPref === 'string' && rawPref.trim() !== ''
      ? Number(rawPref)
      : NaN;

  const theme =
    row.theme === 'dark' || row.theme === 'light' ? row.theme : null;

  return {
    id: authUser.id,
    displayName: rawName || deriveNameFromUser(authUser),
    email,
    avatarUrl,
    currency,
    monthlyBudgetPreference: Number.isFinite(parsedPref) ? parsedPref : null,
    theme,
    nameColumn,
  };
}

export async function fetchUserProfile(
  client: SupabaseClient,
  authUser: User
): Promise<UserProfile | null> {
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error || !data || typeof data !== 'object') {
      return null;
    }
    return mapProfileRow(data as Record<string, unknown>, authUser);
  } catch {
    return null;
  }
}

export async function signUpWithEmail(
  client: SupabaseClient,
  input: SignUpInput,
  redirectOrigin: string
): Promise<AuthActionResult> {
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.email.trim();

  const { data, error } = await client.auth.signUp({
    email: trimmedEmail,
    password: input.password,
    options: {
      data: {
        full_name: trimmedName,
        display_name: trimmedName,
      },
      emailRedirectTo: redirectOrigin,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      error:
        'An account with this email already exists. Please sign in or reset your password.',
    };
  }

  return {
    error: null,
    needsEmailVerification: !data.session,
  };
}

export async function signInWithEmailPassword(
  client: SupabaseClient,
  input: SignInInput
): Promise<AuthActionResult> {
  const { error } = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function signInWithGoogleOAuth(
  client: SupabaseClient,
  redirectOrigin: string
): Promise<AuthActionResult> {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectOrigin,
    },
  });

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function signOutSession(
  client: SupabaseClient
): Promise<AuthActionResult> {
  const { error } = await client.auth.signOut();
  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function sendPasswordRecoveryEmail(
  client: SupabaseClient,
  targetEmail: string,
  redirectOrigin: string
): Promise<AuthActionResult> {
  const { error } = await client.auth.resetPasswordForEmail(
    targetEmail.trim(),
    {
      redirectTo: `${redirectOrigin}/?type=recovery`,
    }
  );
  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function updateAuthenticatedPassword(
  client: SupabaseClient,
  newPassword: string
): Promise<AuthActionResult> {
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function resendSignupVerification(
  client: SupabaseClient,
  targetEmail: string,
  redirectOrigin: string
): Promise<AuthActionResult> {
  const { error } = await client.auth.resend({
    type: 'signup',
    email: targetEmail.trim(),
    options: {
      emailRedirectTo: redirectOrigin,
    },
  });
  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

export async function restoreAuthSession(
  client: SupabaseClient
): Promise<{ session: Session | null; error: string | null }> {
  try {
    const { data, error } = await client.auth.getSession();
    return {
      session: data.session ?? null,
      error: error ? error.message : null,
    };
  } catch (err) {
    return {
      session: null,
      error: err instanceof Error ? err.message : 'Unable to restore session.',
    };
  }
}
