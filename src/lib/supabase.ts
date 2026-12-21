import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

function isConfiguredUrl(url: string): boolean {
  return (
    url.startsWith("https://") &&
    !url.includes("your-project-ref.supabase.co")
  );
}

function isConfiguredKey(key: string): boolean {
  return Boolean(key) && !key.startsWith("your-supabase-");
}

export const isSupabaseConfigured =
  isConfiguredUrl(supabaseUrl) && isConfiguredKey(supabasePublicKey);

/**
 * Public Supabase client (safe for browser & read-only server operations).
 * Null when environment variables are not configured so Phase 1 mock mode works cleanly.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

/**
 * Server-only privileged client for API route handlers that log player runs
 * and increment choice_stats via RPC. NEVER import this inside Client Components.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdminClient must only be called on the server.");
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!isConfiguredUrl(supabaseUrl) || !isConfiguredKey(serviceRoleKey)) {
    return null;
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
