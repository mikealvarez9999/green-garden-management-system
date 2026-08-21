-- =============================================================================
-- 0003_storage.sql
-- Creates the private "templates" Storage bucket that the Edge Function in
-- Phase 7 will fetch .docx files from when rendering quotations / invoices.
--
-- Run AFTER 0001_init.sql. The bucket itself is just metadata; uploading the
-- three .docx files happens via:
--   npx supabase storage upload templates "landscaping quotation template.docx"
--   npx supabase storage upload templates "plants rental quotation template.docx"
--   npx supabase storage upload templates "Green Garden Letterhead Pad (blank).docx"
-- (or via the Storage UI at https://supabase.com/dashboard)
-- =============================================================================

-- Idempotent: insert … on conflict do nothing.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'templates',
  'templates',
  false,   -- private bucket; only service-role key can read
  10485760, -- 10 MB
  array['application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do nothing;

-- The "auth_all" policy on storage.objects is intentionally NOT added; we
-- want this bucket to be readable ONLY by the service-role key (used inside
-- the Edge Function). Clients should never fetch templates directly.

-- =============================================================================
-- Done.
-- =============================================================================