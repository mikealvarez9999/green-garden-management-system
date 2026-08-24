// =============================================================================
// src/app/lib/queries/projects.ts
//
// Maps `projects` (+ `client_purchase_orders`) to the Project shape.
// `milestones` and `client_po` are stored as JSONB on the row itself,
// so a single SELECT is enough to hydrate a Project.
// =============================================================================

import type {
  BillingType,
  Milestone,
  Project,
  ProjectStatus,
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

type ClientPORow = {
  id: string;
  project_id: string;
  po_number: string;
  po_date: string;
  attachment_url: string | null;
  created_at: string;
  updated_at: string;
};

type ProjectRow = {
  id: string;
  name: string;
  client: string;
  location: string;
  billing_type: BillingType;
  status: ProjectStatus;
  progress: number;
  contract_value: string | number;
  monthly_rate: string | number | null;
  supervisor: string;
  start_date: string;
  source_inquiry_id: string;
  source_quotation_id: string;
  milestones: unknown;
  client_po: unknown;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToClientPO(r: ClientPORow): NonNullable<Project["clientPO"]> {
  return {
    poNumber: r.po_number,
    date: isoDate(r.po_date),
    fileAttached: Boolean(r.attachment_url),
  };
}

function rowToProject(r: ProjectRow, po?: ClientPORow): Project {
  // milestones is JSONB; cast through unknown then narrow.
  const ms = Array.isArray(r.milestones) ? (r.milestones as Milestone[]) : [];
  const poJson = r.client_po && typeof r.client_po === "object" ? r.client_po : null;
  const clientPO = po
    ? rowToClientPO(po)
    : poJson && "poNumber" in (poJson as object)
      ? {
          poNumber: String((poJson as { poNumber: unknown }).poNumber ?? ""),
          date: String((poJson as { date: unknown }).date ?? ""),
          fileAttached: Boolean((poJson as { fileAttached: unknown }).fileAttached),
        }
      : undefined;

  const p: Project = {
    id: r.id,
    name: r.name,
    client: r.client,
    location: r.location,
    billingType: r.billing_type,
    status: r.status,
    progress: typeof r.progress === "number" ? r.progress : 0,
    contractValue: dec(r.contract_value),
    supervisor: r.supervisor,
    startDate: isoDate(r.start_date),
    sourceInquiryId: r.source_inquiry_id,
    sourceQuotationId: r.source_quotation_id,
    milestones: ms,
  };
  if (r.monthly_rate !== null && r.monthly_rate !== undefined) {
    p.monthlyRate = dec(r.monthly_rate);
  }
  if (clientPO) p.clientPO = clientPO;
  return p;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listProjects(): Promise<QueryResult<Project[]>> {
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .order("start_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    const rows = (data ?? []) as ProjectRow[];
    return ok(rows.map((r) => rowToProject(r)));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getProject(
  id: string,
): Promise<QueryResult<Project>> {
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const { data: po } = await supabase
      .from("client_purchase_orders")
      .select("*")
      .eq("project_id", id)
      .order("po_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    return ok(
      rowToProject(
        data as ProjectRow,
        (po as ClientPORow | null) ?? undefined,
      ),
    );
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type ProjectDraft = Omit<Project, "milestones"> & { milestones?: Milestone[] };

export async function createProject(
  draft: ProjectDraft,
): Promise<QueryResult<Project>> {
  try {
    const { data, error } = await supabase
      .from("projects")
      .insert({
        id: draft.id,
        name: draft.name,
        client: draft.client,
        location: draft.location,
        billing_type: draft.billingType,
        status: draft.status,
        progress: draft.progress,
        contract_value: draft.contractValue,
        monthly_rate: draft.monthlyRate ?? null,
        supervisor: draft.supervisor,
        start_date: draft.startDate,
        source_inquiry_id: draft.sourceInquiryId,
        source_quotation_id: draft.sourceQuotationId,
        milestones: JSON.stringify(draft.milestones ?? []),
        client_po: JSON.stringify(draft.clientPO ?? {}),
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToProject(data as ProjectRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateProject(
  id: string,
  patch: Partial<ProjectDraft>,
): Promise<QueryResult<Project>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.client !== undefined) dbPatch.client = patch.client;
    if (patch.location !== undefined) dbPatch.location = patch.location;
    if (patch.billingType !== undefined)
      dbPatch.billing_type = patch.billingType;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.progress !== undefined) dbPatch.progress = patch.progress;
    if (patch.contractValue !== undefined)
      dbPatch.contract_value = patch.contractValue;
    if (patch.monthlyRate !== undefined)
      dbPatch.monthly_rate = patch.monthlyRate ?? null;
    if (patch.supervisor !== undefined) dbPatch.supervisor = patch.supervisor;
    if (patch.startDate !== undefined) dbPatch.start_date = patch.startDate;
    if (patch.sourceInquiryId !== undefined)
      dbPatch.source_inquiry_id = patch.sourceInquiryId;
    if (patch.sourceQuotationId !== undefined)
      dbPatch.source_quotation_id = patch.sourceQuotationId;
    if (patch.milestones !== undefined)
      dbPatch.milestones = JSON.stringify(patch.milestones);

    const { data, error } = await supabase
      .from("projects")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToProject(data as ProjectRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function upsertClientPO(
  projectId: string,
  po: { poNumber: string; date: string; fileAttached: boolean },
): Promise<QueryResult<NonNullable<Project["clientPO"]>>> {
  try {
    // Try insert; if the project already has a PO, update the newest one.
    const { data: existing, error: exErr } = await supabase
      .from("client_purchase_orders")
      .select("id")
      .eq("project_id", projectId)
      .order("po_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (exErr) return { data: null, error: { message: exErr.message } };

    let result: ClientPORow;
    if (existing) {
      const { data, error } = await supabase
        .from("client_purchase_orders")
        .update({
          po_number: po.poNumber,
          po_date: po.date,
          attachment_url: po.fileAttached ? "uploaded" : null,
        })
        .eq("id", (existing as { id: string }).id)
        .select("*")
        .single();
      if (error) return { data: null, error: { message: error.message } };
      result = data as ClientPORow;
    } else {
      const { data, error } = await supabase
        .from("client_purchase_orders")
        .insert({
          project_id: projectId,
          po_number: po.poNumber,
          po_date: po.date,
          attachment_url: po.fileAttached ? "uploaded" : null,
        })
        .select("*")
        .single();
      if (error) return { data: null, error: { message: error.message } };
      result = data as ClientPORow;
    }

    // Keep the JSONB mirror in sync so legacy readers still see the PO.
    await supabase
      .from("projects")
      .update({
        client_po: JSON.stringify({
          poNumber: result.po_number,
          date: isoDate(result.po_date),
          fileAttached: Boolean(result.attachment_url),
        }),
      })
      .eq("id", projectId);

    return ok(rowToClientPO(result));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteProject(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function nextProjectId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase.from("projects").select("id");
    if (error) return { data: null, error: { message: error.message } };
    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^PRJ-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`PRJ-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };