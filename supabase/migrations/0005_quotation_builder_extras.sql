-- =============================================================================
-- 0005_quotation_builder_extras.sql
-- -----------------------------------------------------------------------------
-- Persist the editable placeholders that the quotation builder collects.
-- These were previously held only in optimistic local state and lost on reload.
--
-- Adds columns to quotation_versions for the recipient block, custom bullet
-- points, amount-in-words override and signature image.
-- =============================================================================

ALTER TABLE public.quotation_versions
  ADD COLUMN IF NOT EXISTS recipient            TEXT,
  ADD COLUMN IF NOT EXISTS address_line1       TEXT,
  ADD COLUMN IF NOT EXISTS address_line2       TEXT,
  ADD COLUMN IF NOT EXISTS subject             TEXT,
  ADD COLUMN IF NOT EXISTS point1              TEXT,
  ADD COLUMN IF NOT EXISTS point2              TEXT,
  ADD COLUMN IF NOT EXISTS point3              TEXT,
  ADD COLUMN IF NOT EXISTS amount_in_words     TEXT,
  ADD COLUMN IF NOT EXISTS signature_image_data_url TEXT;
