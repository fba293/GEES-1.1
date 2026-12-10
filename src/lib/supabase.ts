/**
 * GEES Supabase browser client.
 * Only the project URL and publishable key may be used in browser code.
 * Secret/service-role keys must remain in trusted server environments only.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface GeesImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

const env = (import.meta as ImportMeta & { env?: GeesImportMetaEnv }).env;
const supabaseUrl = env?.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

const hasSupabaseConfig = Boolean(supabaseUrl && supabasePublishableKey);

/**
 * Null until deployment environment variables are configured.
 * Feature code must check this before issuing requests and keep demo mode explicit.
 */
export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: { 'X-Client-Info': 'gees-web' },
      },
    })
  : null;

export const isSupabaseConfigured = (): boolean => supabase !== null;
