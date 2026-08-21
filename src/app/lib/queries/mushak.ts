// =============================================================================
// src/app/lib/queries/mushak.ts
//
// Maps `mushak_chalans` to the MushakChalan shape.  Single-table adapter.
// =============================================================================

import type { MushakChalan } from "../../types";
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

type MushakRow = {
  id: string;
  chalan_date: string;
  client_name: string;
  description: string;
  amount: string | number;
  vat_amount: string | number;
  invoice_id: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToMushak(r: MushakRow): MushakChalan {
  return {
    id: r.id,
    date: isoDate(r.chalan_date),
    clientName: r.client_name,
    description: r.description,
    amount: dec(r.amount),
    vatAmount: dec(r.vat_amount),
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listMushak(): Promise<QueryResult<MushakChalan[]>> {
  try {
    const { data, error } = await supabase
      .from("mushak_chalans")
      .select("*")
      .order("chalan_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as MushakRow[]).map(rowToMushak));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getMushak(
  id: string,
): Promise<QueryResult<MushakChalan>> {
  try {
    const { data, error } = await supabase
      .from("mushak_chalans")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToMushak(data as MushakRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createMushak(
  draft: Omit<MushakChalan, "id"> & { id?: string },
): Promise<QueryResult<MushakChalan>> {
  try {
    const { data, error } = await supabase
      .from("mushak_chalans")
      .insert({
        id: draft.id ?? "",
        chalan_date: draft.date,
        client_name: draft.clientName,
        description: draft.description,
        amount: draft.amount,
        vat_amount: draft.vatAmount,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToMushak(data as MushakRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateMushak(
  id: string,
  patch: Partial<Omit<MushakChalan, "id">>,
): Promise<QueryResult<MushakChalan>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.date !== undefined) dbPatch.chalan_date = patch.date;
    if (patch.clientName !== undefined) dbPatch.client_name = patch.clientName;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.amount !== undefined) dbPatch.amount = patch.amount;
    if (patch.vatAmount !== undefined) dbPatch.vat_amount = patch.vatAmount;

    const { data, error } = await supabase
      .from("mushak_chalans")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToMushak(data as MushakRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteMushak(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("mushak_chalans").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };
