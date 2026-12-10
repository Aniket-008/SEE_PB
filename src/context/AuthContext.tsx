import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  AuthActionResult,
  deriveNameFromUser,
  fetchUserProfile,
  resendSignupVerification,
  restoreAuthSession,
  sendPasswordRecoveryEmail,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signOutSession,
  SignInInput,
  SignUpInput,
  signUpWithEmail,
  updateAuthenticatedPassword,
  UserProfile,
} from '../utils/authService';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from '../utils/supabase';

export type { AuthActionResult, UserProfile } from '../utils/authService';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  displayName: string;
  email: string;
  loading: boolean;
  profileLoading: boolean;
  isPasswordRecovery: boolean;
  authError: string | null;
  isConfigured: boolean;
  configError: string | null;
  signUp: (input: SignUpInput) => Promise<AuthActionResult>;
  signIn: (input: SignInInput) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  resetPasswordForEmail: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  resendVerificationEmail: (email: string) => Promise<AuthActionResult>;
  updateProfileName: (fullName: string) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function hasRecoveryParamsInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return hash.includes('type=recovery') || search.includes('type=recovery');
}

function extractUrlAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashStr = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashStr);
  return (
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error') ||
    null
  );
}

function clearAuthUrlArtifacts(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const authKeys = ['code', 'error', 'error_code', 'error_description', 'type'];
  let modified = false;
  for (const key of authKeys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      modified = true;
    }
  }
  if (
    url.hash.includes('access_token=') ||
    url.hash.includes('error=') ||
    url.hash.includes('type=recovery')
  ) {
    url.hash = '';
    modified = true;
  }
  if (modified) {
    window.history.replaceState({}, document.title, url.pathname + url.search);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() =>
    hasRecoveryParamsInUrl()
  );
  const [authError, setAuthError] = useState<string | null>(() =>
    extractUrlAuthError()
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    clearAuthUrlArtifacts();
  }, []);

  // Auth state listener & initial session hydration (strictly synchronous inside onAuthStateChange)
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
        setProfile(null);
      }

      setLoading(false);
    });

    void restoreAuthSession(supabase).then(({ session: restored, error }) => {
      if (!isMounted) return;
      if (error) {
        setAuthError(error);
      }
      setSession(restored);
      setUser(restored?.user ?? null);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load corresponding public.profiles row separately when authenticated user changes
  useEffect(() => {
    if (!user || !supabase) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);

    void fetchUserProfile(supabase, user).then((loaded) => {
      if (cancelled) return;
      setProfile(loaded);
      setProfileLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const refreshProfile = useCallback(async () => {
    if (!user || !supabase) return;
    setProfileLoading(true);
    const loaded = await fetchUserProfile(supabase, user);
    setProfile(loaded);
    setProfileLoading(false);
  }, [user]);

  const signUp = useCallback(async (input: SignUpInput): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error:
          supabaseConfigError ||
          'Supabase is not configured. Please check .env.local.',
      };
    }
    return signUpWithEmail(supabase, input, window.location.origin);
  }, []);

  const signIn = useCallback(
    async (input: SignInInput): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigError ||
            'Supabase is not configured. Please check .env.local.',
        };
      }
      clearAuthError();
      const result = await signInWithEmailPassword(supabase, input);
      if (!result.error) {
        clearAuthUrlArtifacts();
      }
      return result;
    },
    [clearAuthError]
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error:
          supabaseConfigError ||
          'Supabase is not configured. Please check .env.local.',
      };
    }
    clearAuthError();
    return signInWithGoogleOAuth(supabase, window.location.origin);
  }, [clearAuthError]);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    const result = supabase
      ? await signOutSession(supabase)
      : { error: null };

    setSession(null);
    setUser(null);
    setProfile(null);
    setIsPasswordRecovery(false);
    clearAuthUrlArtifacts();

    return result;
  }, []);

  const resetPasswordForEmail = useCallback(
    async (targetEmail: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigError ||
            'Supabase is not configured. Please check .env.local.',
        };
      }
      return sendPasswordRecoveryEmail(
        supabase,
        targetEmail,
        window.location.origin
      );
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigError ||
            'Supabase is not configured. Please check .env.local.',
        };
      }
      const result = await updateAuthenticatedPassword(supabase, newPassword);
      if (!result.error) {
        setIsPasswordRecovery(false);
        clearAuthUrlArtifacts();
      }
      return result;
    },
    []
  );

  const resendVerificationEmail = useCallback(
    async (targetEmail: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigError ||
            'Supabase is not configured. Please check .env.local.',
        };
      }
      return resendSignupVerification(
        supabase,
        targetEmail,
        window.location.origin
      );
    },
    []
  );

  const updateProfileName = useCallback(
    async (fullName: string): Promise<AuthActionResult> => {
      const trimmed = fullName.trim();
      if (!trimmed) {
        return { error: 'Display name cannot be empty.' };
      }
      if (!supabase || !user) {
        return { error: 'You must be signed in to update your profile.' };
      }

      const { data: updatedAuth, error: authErr } =
        await supabase.auth.updateUser({
          data: {
            full_name: trimmed,
            display_name: trimmed,
          },
        });

      if (authErr) {
        return { error: authErr.message };
      }

      if (updatedAuth.user) {
        setUser(updatedAuth.user);
      }

      if (profile?.nameColumn) {
        const { error: profileErr } = await supabase
          .from('profiles')
          .update({ [profile.nameColumn]: trimmed })
          .eq('id', user.id);

        if (!profileErr) {
          setProfile((prev) =>
            prev ? { ...prev, displayName: trimmed } : prev
          );
        }
      }

      return { error: null };
    },
    [user, profile]
  );

  const displayName = useMemo(
    () => profile?.displayName || deriveNameFromUser(user),
    [profile, user]
  );

  const email = useMemo(
    () => user?.email || profile?.email || '',
    [user, profile]
  );

  const value: AuthContextValue = {
    user,
    session,
    profile,
    displayName,
    email,
    loading,
    profileLoading,
    isPasswordRecovery,
    authError,
    isConfigured: isSupabaseConfigured,
    configError: supabaseConfigError,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    resetPasswordForEmail,
    updatePassword,
    resendVerificationEmail,
    updateProfileName,
    refreshProfile,
    clearAuthError,
    clearPasswordRecovery,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
