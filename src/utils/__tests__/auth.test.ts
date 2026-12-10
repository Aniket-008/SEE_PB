import { describe, expect, it, vi } from 'vitest';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import {
  deriveNameFromUser,
  fetchUserProfile,
  mapProfileRow,
  resendSignupVerification,
  restoreAuthSession,
  sendPasswordRecoveryEmail,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signOutSession,
  signUpWithEmail,
  updateAuthenticatedPassword,
} from '../authService';

function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-uuid-123',
    app_metadata: {},
    user_metadata: { full_name: 'Priya Nair' },
    aud: 'authenticated',
    created_at: '2026-12-10T10:00:00Z',
    email: 'priya.nair@example.com',
    ...overrides,
  };
}

describe('Supabase Authentication Service Flows', () => {
  it('registers a user and flags email verification when no session is returned', async () => {
    const mockUser = createMockUser({ identities: [{ id: '1' } as never] });
    const signUp = vi.fn().mockResolvedValue({
      data: { user: mockUser, session: null },
      error: null,
    });
    const client = { auth: { signUp } } as unknown as SupabaseClient;

    const result = await signUpWithEmail(
      client,
      {
        fullName: 'Priya Nair',
        email: 'priya.nair@example.com',
        password: 'password123',
      },
      'http://localhost:5173'
    );

    expect(signUp).toHaveBeenCalledWith({
      email: 'priya.nair@example.com',
      password: 'password123',
      options: {
        data: {
          full_name: 'Priya Nair',
          display_name: 'Priya Nair',
        },
        emailRedirectTo: 'http://localhost:5173',
      },
    });
    expect(result).toEqual({ error: null, needsEmailVerification: true });
  });

  it('detects already-registered email when identities array is empty', async () => {
    const signUp = vi.fn().mockResolvedValue({
      data: { user: createMockUser({ identities: [] }), session: null },
      error: null,
    });
    const client = { auth: { signUp } } as unknown as SupabaseClient;

    const result = await signUpWithEmail(
      client,
      {
        fullName: 'Priya Nair',
        email: 'priya.nair@example.com',
        password: 'password123',
      },
      'http://localhost:5173'
    );

    expect(result.error).toContain('already exists');
  });

  it('logs in with email and password and surfaces auth errors cleanly', async () => {
    const signInWithPassword = vi
      .fn()
      .mockResolvedValueOnce({ data: { session: {} }, error: null })
      .mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'Invalid login credentials' },
      });
    const client = { auth: { signInWithPassword } } as unknown as SupabaseClient;

    const ok = await signInWithEmailPassword(client, {
      email: ' priya.nair@example.com ',
      password: 'password123',
    });
    expect(ok).toEqual({ error: null });
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'priya.nair@example.com',
      password: 'password123',
    });

    const fail = await signInWithEmailPassword(client, {
      email: 'priya.nair@example.com',
      password: 'wrong',
    });
    expect(fail).toEqual({ error: 'Invalid login credentials' });
  });

  it('supports password recovery email, password update, verification resend, and Google OAuth', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const resend = vi.fn().mockResolvedValue({ error: null });
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null });
    const client = {
      auth: { resetPasswordForEmail, updateUser, resend, signInWithOAuth },
    } as unknown as SupabaseClient;

    expect(
      await sendPasswordRecoveryEmail(
        client,
        'priya.nair@example.com',
        'http://localhost:5173'
      )
    ).toEqual({ error: null });
    expect(resetPasswordForEmail).toHaveBeenCalledWith('priya.nair@example.com', {
      redirectTo: 'http://localhost:5173/?type=recovery',
    });

    expect(await updateAuthenticatedPassword(client, 'newPass123')).toEqual({
      error: null,
    });
    expect(updateUser).toHaveBeenCalledWith({ password: 'newPass123' });

    expect(
      await resendSignupVerification(
        client,
        'priya.nair@example.com',
        'http://localhost:5173'
      )
    ).toEqual({ error: null });
    expect(resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'priya.nair@example.com',
      options: { emailRedirectTo: 'http://localhost:5173' },
    });

    expect(await signInWithGoogleOAuth(client, 'http://localhost:5173')).toEqual({
      error: null,
    });
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173' },
    });
  });

  it('restores persisted session and handles logout', async () => {
    const mockSession = {
      access_token: 'jwt-token',
      user: createMockUser(),
    } as Session;
    const getSession = vi.fn().mockResolvedValue({
      data: { session: mockSession },
      error: null,
    });
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const client = { auth: { getSession, signOut } } as unknown as SupabaseClient;

    const restored = await restoreAuthSession(client);
    expect(restored.session?.user.email).toBe('priya.nair@example.com');
    expect(restored.error).toBeNull();

    const logoutRes = await signOutSession(client);
    expect(logoutRes).toEqual({ error: null });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('loads and maps public.profiles without hardcoded sample identities', async () => {
    const authUser = createMockUser({
      email: 'rohan.verma@example.com',
      user_metadata: { full_name: 'Rohan Verma' },
    });

    const mapped = mapProfileRow(
      {
        id: authUser.id,
        display_name: 'Rohan V.',
        email: 'rohan.verma@example.com',
        currency: 'INR',
        monthly_budget_preference: 30000,
        theme: 'dark',
      },
      authUser
    );

    expect(mapped.displayName).toBe('Rohan V.');
    expect(mapped.email).toBe('rohan.verma@example.com');
    expect(mapped.nameColumn).toBe('display_name');
    expect(mapped.monthlyBudgetPreference).toBe(30000);
    expect(mapped.theme).toBe('dark');

    const maybeSingle = vi.fn().mockResolvedValue({
      data: { full_name: 'Rohan Verma', email: 'rohan.verma@example.com' },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    const client = { from } as unknown as SupabaseClient;

    const profile = await fetchUserProfile(client, authUser);
    expect(from).toHaveBeenCalledWith('profiles');
    expect(profile?.displayName).toBe('Rohan Verma');
    expect(profile?.nameColumn).toBe('full_name');

    expect(
      deriveNameFromUser(
        createMockUser({ email: 'ananya@example.com', user_metadata: {} })
      )
    ).toBe('ananya');
  });
});
