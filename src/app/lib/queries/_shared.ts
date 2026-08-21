// =============================================================================
// src/app/lib/queries/_shared.ts
// Tiny helpers shared by every queries/*.ts file.
// Keep this file dependency-free so tree-shaking can drop it entirely when
// a future bundle only imports a subset of query functions.
// =============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "../supabase";

/**
 * Default export is the singleton browser client.
 * Tests can import `supabase` directly or instantiate their own client
 * via `createSupabaseClient()` in src/app/lib/supabase.ts.
 */
export { supabase };

/**
 * Re-export the type for callers that want to type their own wrappers.
 * (E.g. Phase 5 AuthContext.)
 */
export type { SupabaseClient };

/**
 * Postgres `date` columns come back as ISO `YYYY-MM-DD` strings.
 * `timestamp` columns come back as ISO `YYYY-MM-DDTHH:mm:ss.sssZ`.
 *
 * The UI only needs `YYYY-MM-DD` (or a full ISO string for createdAt).
 * These helpers normalize once at the boundary so no caller has to think
 * about it.
 */
export function isoDate(s: string | null | undefined): string {
  if (!s) return "";
  // Postgres returns "2026-04-20" for date, and "2026-04-20T00:00:00+00:00"
  // for timestamptz. Slice off the time portion if present.
  return s.length >= 10 ? s.slice(0, 10) : s;
}

export function isoTimestamp(s: string | null | undefined): string {
  return s ?? new Date().toISOString();
}

/**
 * Postgres `numeric` comes back as a string from Supabase (to avoid
 * JS floating-point loss). The UI treats money/quantities as numbers.
 * `numeric` is a function name on global scope too, so we call this `dec`.
 */
export function dec(n: string | number | null | undefined): number {
  if (n === null || n === undefined) return 0;
  const v = typeof n === "string" ? parseFloat(n) : n;
  return Number.isFinite(v) ? v : 0;
}

/**
 * UUIDs come back as strings; entities in `types.ts` use string ids.
 * This helper is a no-op kept for symmetry with `isoDate` / `dec`.
 */
export function id(s: string | null | undefined): string {
  return s ?? "";
}

/**
 * Generic error envelope. Every query returns `{ data, error }` so the
 * UI layer can render either branch without try/catch noise.
 */
export type QueryResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

export function ok<T>(data: T): QueryResult<T> {
  return { data, error: null };
}

export function fail<T = never>(message: string): QueryResult<T> {
  return { data: null, error: { message } };
}

/**
 * Wrap a Supabase error into our envelope. Always safe to call with any value.
 */
export function asError(e: unknown): { message: string } {
  if (e instanceof Error) return { message: e.message };
  if (typeof e === "object" && e !== null && "message" in e) {
    return { message: String((e as { message: unknown }).message) };
  }
  return { message: String(e) };
}
