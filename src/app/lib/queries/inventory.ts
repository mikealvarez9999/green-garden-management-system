// =============================================================================
// src/app/lib/queries/inventory.ts
//
// Maps `inventory_items` and `inventory_transactions` to the
// InventoryItem + InventoryTransaction shapes.
//
// Hydration: listInventoryItems() loads every item with its transactions
// already grouped (one DB round-trip per child table + a Map pass).
// =============================================================================

import type {
  InventoryItem,
  InventoryTransaction,
} from "../../types";
import {
  asError,
  dec,
  isoDate,
  ok,
  supabase,
  type QueryResult,
} from "./_shared";

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

type InventoryItemRow = {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: string | number;
  reorder_level: string | number;
  created_at: string;
  updated_at: string;
};

type InventoryTxnRow = {
  id: string;
  item_id: string;
  type: "addition" | "deduction" | "adjustment";
  quantity: string | number;
  txn_date: string;
  reason: string;
  project_id: string | null;
  spo_id: string | null;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToTransaction(r: InventoryTxnRow): InventoryTransaction {
  return {
    id: r.id,
    itemId: r.item_id,
    type: r.type,
    quantity: dec(r.quantity),
    date: isoDate(r.txn_date),
    reason: r.reason,
  };
}

function rowToItem(
  r: InventoryItemRow,
  txns: InventoryTransaction[] = [],
): InventoryItem {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    unit: r.unit,
    currentStock: dec(r.current_stock),
    reorderLevel: dec(r.reorder_level),
    transactions: txns,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listInventoryItems(): Promise<QueryResult<InventoryItem[]>> {
  try {
    const [itemsRes, txnsRes] = await Promise.all([
      supabase.from("inventory_items").select("*"),
      supabase.from("inventory_transactions").select("*"),
    ]);
    if (itemsRes.error)
      return { data: null, error: { message: itemsRes.error.message } };
    if (txnsRes.error)
      return { data: null, error: { message: txnsRes.error.message } };

    const txnsByItem = new Map<string, InventoryTransaction[]>();
    for (const t of (txnsRes.data ?? []) as InventoryTxnRow[]) {
      const arr = txnsByItem.get(t.item_id) ?? [];
      arr.push(rowToTransaction(t));
      txnsByItem.set(t.item_id, arr);
    }
    for (const arr of txnsByItem.values()) {
      arr.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    }

    const rows = (itemsRes.data ?? []) as InventoryItemRow[];
    return ok(rows.map((r) => rowToItem(r, txnsByItem.get(r.id) ?? [])));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getInventoryItem(
  id: string,
): Promise<QueryResult<InventoryItem>> {
  try {
    const { data, error } = await supabase
      .from("inventory_items")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };
    const { data: txns, error: tErr } = await supabase
      .from("inventory_transactions")
      .select("*")
      .eq("item_id", id)
      .order("txn_date", { ascending: false });
    if (tErr) return { data: null, error: { message: tErr.message } };
    const item = rowToItem(
      data as InventoryItemRow,
      ((txns ?? []) as InventoryTxnRow[]).map(rowToTransaction),
    );
    return ok(item);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createInventoryItem(
  draft: Omit<InventoryItem, "transactions">,
): Promise<QueryResult<InventoryItem>> {
  try {
    const { data, error } = await supabase
      .from("inventory_items")
      .insert({
        id: draft.id,
        name: draft.name,
        category: draft.category,
        unit: draft.unit,
        current_stock: draft.currentStock,
        reorder_level: draft.reorderLevel,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToItem(data as InventoryItemRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateInventoryItem(
  id: string,
  patch: Partial<Omit<InventoryItem, "id" | "transactions">>,
): Promise<QueryResult<InventoryItem>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.category !== undefined) dbPatch.category = patch.category;
    if (patch.unit !== undefined) dbPatch.unit = patch.unit;
    if (patch.currentStock !== undefined)
      dbPatch.current_stock = patch.currentStock;
    if (patch.reorderLevel !== undefined)
      dbPatch.reorder_level = patch.reorderLevel;

    const { data, error } = await supabase
      .from("inventory_items")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToItem(data as InventoryItemRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteInventoryItem(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("inventory_items").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

/**
 * Record a stock transaction.  Side effect: also updates the item's
 * `current_stock` so the listing view shows the new running total.
 *
 * The delta direction follows the txn type:
 *   addition     -> +quantity
 *   deduction    -> -quantity
 *   adjustment   -> +quantity (delta, may be negative)
 *
 * Uses the atomic RPC `adjust_inventory_stock` when available, with
 * a fallback to the legacy two-step path if the migration hasn't been
 * applied yet.
 */
export async function addInventoryTransaction(
  draft: Omit<InventoryTransaction, "id"> & { projectId?: string; spoId?: string },
): Promise<QueryResult<InventoryTransaction>> {
  try {
    // Try atomic RPC first
    const rpcRes = await supabase.rpc("adjust_inventory_stock", {
      p_item_id: draft.itemId,
      p_type: draft.type,
      p_quantity: draft.quantity,
      p_reason: draft.reason,
      p_txn_date: draft.date,
      p_project_id: (draft as unknown as { projectId?: string }).projectId ?? null,
      p_spo_id: (draft as unknown as { spoId?: string }).spoId ?? null,
    });
    if (!rpcRes.error) {
      const txnId = rpcRes.data as string;
      const { data, error } = await supabase.from("inventory_transactions").select("*").eq("id", txnId).single();
      if (error) return { data: null, error: { message: error.message } };
      return ok(rowToTransaction(data as InventoryTxnRow));
    }
    // Fallback if RPC doesn't exist yet (migration not applied)
    if (rpcRes.error && !rpcRes.error.message.includes("does not exist")) {
      // Real error from RPC (e.g., insufficient stock), surface it
      return { data: null, error: { message: rpcRes.error.message } };
    }

    // Legacy two-step path
    const { data: item, error: itemErr } = await supabase
      .from("inventory_items")
      .select("current_stock")
      .eq("id", draft.itemId)
      .single();
    if (itemErr) return { data: null, error: { message: itemErr.message } };

    const current = dec((item as { current_stock: string | number }).current_stock);
    let next = current;
    if (draft.type === "addition") next = current + draft.quantity;
    else if (draft.type === "deduction") next = current - draft.quantity;
    else if (draft.type === "adjustment") next = current + draft.quantity;

    if (next < 0) return { data: null, error: { message: `Insufficient stock: cannot set to ${next}.` } };

    const { data, error } = await supabase
      .from("inventory_transactions")
      .insert({
        item_id: draft.itemId,
        type: draft.type,
        quantity: draft.quantity,
        txn_date: draft.date,
        reason: draft.reason,
        project_id: (draft as unknown as { projectId?: string }).projectId ?? null,
        spo_id: (draft as unknown as { spoId?: string }).spoId ?? null,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const { error: upErr } = await supabase
      .from("inventory_items")
      .update({ current_stock: next })
      .eq("id", draft.itemId);
    if (upErr) {
      // Attempt to rollback the transaction row
      await supabase.from("inventory_transactions").delete().eq("id", (data as InventoryTxnRow).id);
      return { data: null, error: { message: upErr.message } };
    }

    return ok(rowToTransaction(data as InventoryTxnRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };