/**
 * Supabase client (browser).
 *
 * The browser app uses only the ANON key. The service-role key is reserved
 * for trusted server contexts (Edge Functions, scripts) and is never bundled
 * into the client.
 *
 * Session persistence + auto-refresh are enabled so the 30-minute idle
 * logout in AuthContext can rely on a live, refreshed JWT.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  // Surface a clear runtime error instead of silently producing a broken client.
  // This message intentionally names the missing variables so the developer
  // can fix .env.local without digging through code.
  throw new Error(
    "[supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. " +
      "Copy .env.local.example to .env.local and fill in the values from " +
      "your Supabase project Settings -> API.",
  );
}

export const supabase: SupabaseClient = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: "ggms.auth",
  },
});

/** Helper for tests / scripts that need a one-off client with different options. */
export function createSupabaseClient(overrides?: {
  url?: string;
  key?: string;
}): SupabaseClient {
  return createClient(overrides?.url ?? url!, overrides?.key ?? anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}