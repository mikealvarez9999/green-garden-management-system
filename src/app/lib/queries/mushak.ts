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
  client_tin: string | null;
  description: string;
  amount: string | number;
  vat_amount: string | number;
  amount_in_words: string | null;
  bank_branch: string | null;
  deposit_date: string | null;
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
    clientTin: r.client_tin ?? "",
    description: r.description,
    amount: dec(r.amount),
    vatAmount: dec(r.vat_amount),
    amountInWords: r.amount_in_words ?? "",
    bankBranch: r.bank_branch ?? "",
    depositDate: r.deposit_date ? isoDate(r.deposit_date) : undefined,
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
        client_tin: draft.clientTin || null,
        description: draft.description,
        amount: draft.amount,
        vat_amount: draft.vatAmount,
        amount_in_words: draft.amountInWords || null,
        bank_branch: draft.bankBranch || null,
        deposit_date: draft.depositDate || null,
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
    if (patch.clientTin !== undefined) dbPatch.client_tin = patch.clientTin || null;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.amount !== undefined) dbPatch.amount = patch.amount;
    if (patch.vatAmount !== undefined) dbPatch.vat_amount = patch.vatAmount;
    if (patch.amountInWords !== undefined) dbPatch.amount_in_words = patch.amountInWords || null;
    if (patch.bankBranch !== undefined) dbPatch.bank_branch = patch.bankBranch || null;
    if (patch.depositDate !== undefined) dbPatch.deposit_date = patch.depositDate || null;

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

export async function nextMushakId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase.from("mushak_chalans").select("id");
    if (error) return { data: null, error: { message: error.message } };
    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^MSK-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`MSK-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };
