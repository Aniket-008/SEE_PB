import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseHealthCheckResult {
  ok: boolean;
  configured: boolean;
  message: string;
  latencyMs?: number;
  error?: string;
}

interface EnvValidationResult {
  valid: boolean;
  url: string;
  publishableKey: string;
  error: string | null;
}

const PLACEHOLDER_VALUES = new Set([
  'USE_THE_PUBLISHABLE_KEY_I_PROVIDED',
  'your-supabase-publishable-key',
  'your_publishable_key',
  'https://your-project-ref.supabase.co',
]);

function validateSupabaseEnv(
  rawUrl: string | undefined,
  rawKey: string | undefined
): EnvValidationResult {
  const url = rawUrl?.trim() ?? '';
  const publishableKey = rawKey?.trim() ?? '';

  if (!url && !publishableKey) {
    return {
      valid: false,
      url: '',
      publishableKey: '',
      error:
        'Missing VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in environment configuration.',
    };
  }

  if (!url || PLACEHOLDER_VALUES.has(url)) {
    return {
      valid: false,
      url: '',
      publishableKey: '',
      error: 'Missing or unconfigured VITE_SUPABASE_URL in environment configuration.',
    };
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return {
        valid: false,
        url: '',
        publishableKey: '',
        error: 'VITE_SUPABASE_URL must use http:// or https://.',
      };
    }
  } catch {
    return {
      valid: false,
      url: '',
      publishableKey: '',
      error: 'VITE_SUPABASE_URL is not a valid URL.',
    };
  }

  if (!publishableKey || PLACEHOLDER_VALUES.has(publishableKey)) {
    return {
      valid: false,
      url: '',
      publishableKey: '',
      error:
        'Missing or unconfigured VITE_SUPABASE_PUBLISHABLE_KEY in environment configuration.',
    };
  }

  if (publishableKey.startsWith('sb_secret_')) {
    return {
      valid: false,
      url: '',
      publishableKey: '',
      error:
        'Secret/service-role keys must never be used in frontend code. Use VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  return {
    valid: true,
    url: url.replace(/\/+$/, ''),
    publishableKey,
    error: null,
  };
}

const envValidation = validateSupabaseEnv(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);

export const isSupabaseConfigured = envValidation.valid;
export const supabaseConfigError = envValidation.error;

/**
 * Single reusable Supabase client instance.
 * Null when required environment variables are missing or invalid so callers can degrade gracefully.
 */
export const supabase: SupabaseClient | null = envValidation.valid
  ? createClient(envValidation.url, envValidation.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Returns the initialized Supabase client or throws a clear configuration error.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      envValidation.error ||
        'Supabase client is not configured. Check .env.local for VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return supabase;
}

/**
 * Verifies Supabase configuration, auth client readiness, and network/API key reachability.
 * Gracefully handles missing environment values and connection errors without throwing.
 */
export async function checkSupabaseConnection(
  timeoutMs = 8000
): Promise<SupabaseHealthCheckResult> {
  if (!envValidation.valid || !supabase) {
    return {
      ok: false,
      configured: false,
      message:
        envValidation.error ||
        'Supabase environment variables are missing.',
      error: envValidation.error || 'MISSING_ENV',
    };
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      return {
        ok: false,
        configured: true,
        message: 'Supabase auth client returned an error.',
        latencyMs: Date.now() - startedAt,
        error: sessionError.message,
      };
    }

    const response = await fetch(`${envValidation.url}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: envValidation.publishableKey,
      },
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      return {
        ok: false,
        configured: true,
        message:
          response.status === 401 || response.status === 403
            ? 'Supabase rejected the publishable key (unauthorized).'
            : `Supabase health check returned HTTP ${response.status}.`,
        latencyMs,
        error: `HTTP ${response.status} ${response.statusText}`.trim(),
      };
    }

    return {
      ok: true,
      configured: true,
      message: 'Connected to Supabase successfully.',
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const errMsg = isAbort
      ? `Connection timed out after ${timeoutMs}ms.`
      : err instanceof Error
      ? err.message
      : 'Unknown connection error.';

    return {
      ok: false,
      configured: true,
      message: 'Unable to reach Supabase project.',
      latencyMs,
      error: errMsg,
    };
  } finally {
    clearTimeout(timer);
  }
}
