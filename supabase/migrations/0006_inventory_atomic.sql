-- =============================================================================
-- 0006_inventory_atomic.sql
-- -----------------------------------------------------------------------------
-- Atomic inventory stock adjustment.
-- Previously addInventoryTransaction did a read-modify-write in the client
-- (two round-trips, race-prone, and the "adjustment" type mistakenly SET
-- stock instead of applying a delta).
--
-- This function runs entirely in Postgres as a single transaction.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_item_id TEXT,
  p_type TEXT,
  p_quantity NUMERIC,
  p_reason TEXT,
  p_txn_date DATE DEFAULT CURRENT_DATE,
  p_project_id TEXT DEFAULT NULL,
  p_spo_id TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current NUMERIC;
  v_next NUMERIC;
  v_txn_id UUID;
BEGIN
  IF p_type NOT IN ('addition','deduction','adjustment') THEN
    RAISE EXCEPTION 'Invalid inventory type: %', p_type;
  END IF;

  IF p_quantity IS NULL THEN
    RAISE EXCEPTION 'Quantity is required';
  END IF;

  -- Lock the item row for update
  SELECT current_stock INTO v_current
  FROM public.inventory_items
  WHERE id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item % not found', p_item_id;
  END IF;

  IF p_type = 'addition' THEN
    v_next := v_current + p_quantity;
  ELSIF p_type = 'deduction' THEN
    v_next := v_current - p_quantity;
  ELSE -- adjustment: delta semantics (positive or negative)
    v_next := v_current + p_quantity;
  END IF;

  IF v_next < 0 THEN
    RAISE EXCEPTION 'Insufficient stock: % has % but adjustment would set to %', p_item_id, v_current, v_next;
  END IF;

  INSERT INTO public.inventory_transactions (item_id, type, quantity, txn_date, reason, project_id, spo_id)
  VALUES (p_item_id, p_type, p_quantity, p_txn_date, COALESCE(p_reason,''), p_project_id, p_spo_id)
  RETURNING id INTO v_txn_id;

  UPDATE public.inventory_items
  SET current_stock = v_next, updated_at = now()
  WHERE id = p_item_id;

  RETURN v_txn_id;
END;
$$;

-- Fix procurement status mapping: keep 'cancelled' as is (client previously coerced to 'ordered')
-- No schema change needed, just ensure the check constraint allows it (it already does).
