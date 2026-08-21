// =============================================================================
// src/app/lib/queries/suppliers.ts
//
// Maps `suppliers`.  The TS `Supplier` shape drops `email` and `address`
// from the DB row (mockData doesn't carry them), so the mapper silently
// drops those columns for caller convenience.
// =============================================================================

import type { Supplier } from "../../types";
import { asError, ok, supabase, type QueryResult } from "./_shared";

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

type SupplierRow = {
  id: string;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  categories: string[];
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToSupplier(r: SupplierRow): Supplier {
  return {
    id: r.id,
    name: r.name,
    contactPerson: r.contact_person,
    phone: r.phone,
    categories: Array.isArray(r.categories) ? r.categories : [],
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listSuppliers(): Promise<QueryResult<Supplier[]>> {
  try {
    const { data, error } = await supabase
      .from("suppliers")
      .select("*")
      .order("name", { ascending: true });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as SupplierRow[]).map(rowToSupplier));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getSupplier(
  id: string,
): Promise<QueryResult<Supplier>> {
  try {
    const { data, error } = await supabase
      .from("suppliers")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToSupplier(data as SupplierRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createSupplier(
  draft: Omit<Supplier, "id"> & { id?: string },
): Promise<QueryResult<Supplier>> {
  try {
    const insertRow = {
      id: draft.id ?? "",
      name: draft.name,
      contact_person: draft.contactPerson,
      phone: draft.phone,
      categories: draft.categories,
    };
    const { data, error } = await supabase
      .from("suppliers")
      .insert(insertRow)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToSupplier(data as SupplierRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateSupplier(
  id: string,
  patch: Partial<Omit<Supplier, "id">>,
): Promise<QueryResult<Supplier>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.contactPerson !== undefined)
      dbPatch.contact_person = patch.contactPerson;
    if (patch.phone !== undefined) dbPatch.phone = patch.phone;
    if (patch.categories !== undefined) dbPatch.categories = patch.categories;

    const { data, error } = await supabase
      .from("suppliers")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToSupplier(data as SupplierRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteSupplier(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("suppliers").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}
