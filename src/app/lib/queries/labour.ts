// =============================================================================
// src/app/lib/queries/labour.ts
//
// Maps `labour_assignments`.  Single-table; the TS shape maps almost
// 1:1 to the DB columns apart from snake_case -> camelCase.
// =============================================================================

import type { LabourAssignment } from "../../types";
import {
  asError,
  isoDate,
  ok,
  supabase,
  type QueryResult,
} from "./_shared";

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

type LabourRow = {
  id: string;
  project_id: string;
  worker_type: string;
  count: number;
  assigned_date: string;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToLabour(r: LabourRow): LabourAssignment {
  return {
    id: r.id,
    projectId: r.project_id,
    workerType: r.worker_type,
    count: r.count,
    date: isoDate(r.assigned_date),
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listLabour(): Promise<QueryResult<LabourAssignment[]>> {
  try {
    const { data, error } = await supabase
      .from("labour_assignments")
      .select("*")
      .order("assigned_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as LabourRow[]).map(rowToLabour));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function listLabourForProject(
  projectId: string,
): Promise<QueryResult<LabourAssignment[]>> {
  try {
    const { data, error } = await supabase
      .from("labour_assignments")
      .select("*")
      .eq("project_id", projectId)
      .order("assigned_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as LabourRow[]).map(rowToLabour));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createLabourAssignment(
  draft: Omit<LabourAssignment, "id">,
): Promise<QueryResult<LabourAssignment>> {
  try {
    const { data, error } = await supabase
      .from("labour_assignments")
      .insert({
        project_id: draft.projectId,
        worker_type: draft.workerType,
        count: draft.count,
        assigned_date: draft.date,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToLabour(data as LabourRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateLabourAssignment(
  id: string,
  patch: Partial<Omit<LabourAssignment, "id">>,
): Promise<QueryResult<LabourAssignment>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.projectId !== undefined) dbPatch.project_id = patch.projectId;
    if (patch.workerType !== undefined) dbPatch.worker_type = patch.workerType;
    if (patch.count !== undefined) dbPatch.count = patch.count;
    if (patch.date !== undefined) dbPatch.assigned_date = patch.date;

    const { data, error } = await supabase
      .from("labour_assignments")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToLabour(data as LabourRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteLabourAssignment(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase
      .from("labour_assignments")
      .delete()
      .eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { isoDate };