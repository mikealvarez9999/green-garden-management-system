// =============================================================================
// src/app/lib/queries/procurement.ts
//
// Maps `procurement_requests` and `supplier_purchase_orders` to the
// ProcurementRequest + SupplierPO shapes.  The TS types store materials /
// items as `{ name, quantity }[]` and the DB row mirrors that via JSONB.
// =============================================================================

import type {
  ProcurementRequest,
  SupplierPO,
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

type MaterialEntry = { name: string; quantity: string };

type ProcurementRow = {
  id: string;
  project_id: string;
  materials: unknown;
  request_date: string;
  status: "pending" | "ordered" | "fulfilled";
  created_at: string;
  updated_at: string;
};

type SupplierPORow = {
  id: string;
  procurement_request_id: string;
  supplier_id: string;
  items: unknown;
  cost: string | number;
  order_date: string;
  status: "ordered" | "partially-received" | "received" | "cancelled";
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToProcurement(r: ProcurementRow): ProcurementRequest {
  const mats = Array.isArray(r.materials) ? (r.materials as MaterialEntry[]) : [];
  return {
    id: r.id,
    projectId: r.project_id,
    materials: mats.map((m) => ({ name: String(m.name ?? ""), quantity: String(m.quantity ?? "") })),
    date: isoDate(r.request_date),
    status: r.status,
  };
}

function rowToSupplierPO(r: SupplierPORow): SupplierPO {
  const items = Array.isArray(r.items) ? (r.items as MaterialEntry[]) : [];
  return {
    id: r.id,
    procurementRequestId: r.procurement_request_id,
    supplierId: r.supplier_id,
    items: items.map((i) => ({ name: String(i.name ?? ""), quantity: String(i.quantity ?? "") })),
    cost: dec(r.cost),
    date: isoDate(r.order_date),
    status: r.status,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listProcurementRequests(): Promise<
  QueryResult<ProcurementRequest[]>
> {
  try {
    const { data, error } = await supabase
      .from("procurement_requests")
      .select("*")
      .order("request_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(
      ((data ?? []) as ProcurementRow[]).map(rowToProcurement),
    );
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function listSupplierPOs(): Promise<QueryResult<SupplierPO[]>> {
  try {
    const { data, error } = await supabase
      .from("supplier_purchase_orders")
      .select("*")
      .order("order_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as SupplierPORow[]).map(rowToSupplierPO));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes — procurement_requests
// ---------------------------------------------------------------------------

export async function createProcurementRequest(
  draft: Omit<ProcurementRequest, "id"> & { id?: string },
): Promise<QueryResult<ProcurementRequest>> {
  try {
    const { data, error } = await supabase
      .from("procurement_requests")
      .insert({
        id: draft.id ?? "",
        project_id: draft.projectId,
        materials: JSON.stringify(draft.materials),
        request_date: draft.date,
        status: draft.status,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToProcurement(data as ProcurementRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateProcurementRequest(
  id: string,
  patch: Partial<Omit<ProcurementRequest, "id">>,
): Promise<QueryResult<ProcurementRequest>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.projectId !== undefined) dbPatch.project_id = patch.projectId;
    if (patch.materials !== undefined)
      dbPatch.materials = JSON.stringify(patch.materials);
    if (patch.date !== undefined) dbPatch.request_date = patch.date;
    if (patch.status !== undefined) dbPatch.status = patch.status;

    const { data, error } = await supabase
      .from("procurement_requests")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToProcurement(data as ProcurementRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteProcurementRequest(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase
      .from("procurement_requests")
      .delete()
      .eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes — supplier_purchase_orders
// ---------------------------------------------------------------------------

export async function createSupplierPO(
  draft: Omit<SupplierPO, "id"> & { id?: string },
): Promise<QueryResult<SupplierPO>> {
  try {
    const { data, error } = await supabase
      .from("supplier_purchase_orders")
      .insert({
        id: draft.id ?? "",
        procurement_request_id: draft.procurementRequestId,
        supplier_id: draft.supplierId,
        items: JSON.stringify(draft.items),
        cost: draft.cost,
        order_date: draft.date,
        status: draft.status,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToSupplierPO(data as SupplierPORow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateSupplierPO(
  id: string,
  patch: Partial<Omit<SupplierPO, "id">>,
): Promise<QueryResult<SupplierPO>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.procurementRequestId !== undefined)
      dbPatch.procurement_request_id = patch.procurementRequestId;
    if (patch.supplierId !== undefined)
      dbPatch.supplier_id = patch.supplierId;
    if (patch.items !== undefined)
      dbPatch.items = JSON.stringify(patch.items);
    if (patch.cost !== undefined) dbPatch.cost = patch.cost;
    if (patch.date !== undefined) dbPatch.order_date = patch.date;
    if (patch.status !== undefined) dbPatch.status = patch.status;

    const { data, error } = await supabase
      .from("supplier_purchase_orders")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToSupplierPO(data as SupplierPORow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteSupplierPO(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase
      .from("supplier_purchase_orders")
      .delete()
      .eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function nextProcurementId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase.from("procurement_requests").select("id");
    if (error) return { data: null, error: { message: error.message } };
    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^PRC-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`PRC-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };