-- =============================================================================
-- 0004_mushak_extra_fields.sql
-- -----------------------------------------------------------------------------
-- Extend `mushak_chalans` with the four fields that the Mushak 6.3 chalan
-- template needs and the client_mushak_form already collects:
--
--   client_tin         TEXT        -- BIN/TIN of the assessee
--   amount_in_words     TEXT        -- optional English override
--   bank_branch         TEXT        -- name + branch where deposit was made
--   deposit_date        DATE        -- when the deposit hit the bank
--
-- All four are optional so existing rows (and the existing migration runner)
-- don't need a backfill.
-- =============================================================================

ALTER TABLE public.mushak_chalans
  ADD COLUMN IF NOT EXISTS client_tin      TEXT,
  ADD COLUMN IF NOT EXISTS amount_in_words TEXT,
  ADD COLUMN IF NOT EXISTS bank_branch     TEXT,
  ADD COLUMN IF NOT EXISTS deposit_date    DATE;
