// =============================================================================
// Shared CORS headers for all Edge Functions in this project.
//
// The frontend (Vercel-served PWA at a different origin) needs CORS preflight
// responses to succeed. Supabase Edge Functions only get permissive defaults
// for *same-origin* calls — for cross-origin calls (our case) we need to echo
// back the appropriate headers ourselves.
//
// Keep this list aligned with what the Supabase JS client sends.
// =============================================================================

export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};