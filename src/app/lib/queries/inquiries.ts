// =============================================================================
// src/app/lib/queries/inquiries.ts
//
// Maps the `inquiries` and `site_visits` tables to the Inquiry shape in
// src/app/types.ts.  All writes go to `inquiries`; site_visits get their own
// addSiteVisit() helper so the UI can append visits without refetching.
// =============================================================================

import type {
  Inquiry,
  InquiryStatus,
  SiteVisit,
} from "../../types";
import {
  asError,
  dec,
  isoDate,
  ok,
  isoTimestamp,
  supabase,
  type QueryResult,
} from "./_shared";

// ---------------------------------------------------------------------------
// Row shapes returned by Supabase (snake_case + raw types).
// Kept private to this module so callers can't accidentally pass a DB row
// into a UI component expecting the camelCase Inquiry.
// ---------------------------------------------------------------------------

type InquiryRow = {
  id: string;
  client_name: string;
  contact_person: string;
  phone: string;
  email: string;
  contact_channel: "phone" | "email" | "referral";
  requirement_notes: string;
  created_date: string;
  status: InquiryStatus;
  converted_project_id: string | null;
  created_at: string;
  updated_at: string;
};

type SiteVisitRow = {
  id: string;
  inquiry_id: string;
  visit_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToSiteVisit(r: SiteVisitRow): SiteVisit {
  return {
    id: r.id,
    date: isoDate(r.visit_date),
    notes: r.notes,
  };
}

function rowToInquiry(
  r: InquiryRow,
  siteVisits: SiteVisit[] = [],
): Inquiry {
  return {
    id: r.id,
    clientName: r.client_name,
    contactPerson: r.contact_person,
    phone: r.phone,
    email: r.email,
    contactChannel: r.contact_channel,
    requirementNotes: r.requirement_notes,
    createdDate: isoDate(r.created_date),
    status: r.status,
    siteVisits,
    quotationIds: [], // filled in by callers if needed; quotations() returns its own hydration
    convertedProjectId: r.converted_project_id ?? undefined,
  };
}

function rowToInquiryBare(r: InquiryRow): Inquiry {
  // Used in list context where site visits / quotation ids aren't eagerly
  // loaded — callers that need them should call getInquiry(id) instead.
  return rowToInquiry(r, []);
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * List every inquiry ordered newest-first.  Returns bare inquiries
 * (no nested site visits, no quotation ids) to keep the listing cheap.
 * Use getInquiry(id) for the full hydrated view.
 */
export async function listInquiries(): Promise<QueryResult<Inquiry[]>> {
  try {
    const { data, error } = await supabase
      .from("inquiries")
      .select("*")
      .order("created_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    const rows = (data ?? []) as InquiryRow[];
    return ok(rows.map(rowToInquiryBare));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

/**
 * Single inquiry with site_visits eagerly loaded.  The UI's inquiry detail
 * page needs both, and the load is bounded.
 */
export async function getInquiry(
  id: string,
): Promise<QueryResult<Inquiry>> {
  try {
    const { data, error } = await supabase
      .from("inquiries")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const { data: visits, error: vErr } = await supabase
      .from("site_visits")
      .select("*")
      .eq("inquiry_id", id)
      .order("visit_date", { ascending: false });
    if (vErr) return { data: null, error: { message: vErr.message } };

    const inquiry = rowToInquiry(
      data as InquiryRow,
      ((visits ?? []) as SiteVisitRow[]).map(rowToSiteVisit),
    );
    return ok(inquiry);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

/**
 * List site visits for one inquiry.  Cheap; only called from detail view
 * if you want to refresh the visits table without re-fetching the inquiry.
 */
export async function listSiteVisits(
  inquiryId: string,
): Promise<QueryResult<SiteVisit[]>> {
  try {
    const { data, error } = await supabase
      .from("site_visits")
      .select("*")
      .eq("inquiry_id", inquiryId)
      .order("visit_date", { ascending: false });
    if (error) return { data: null, error: { message: error.message } };
    return ok(((data ?? []) as SiteVisitRow[]).map(rowToSiteVisit));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type InquiryDraft = Omit<Inquiry, "siteVisits" | "quotationIds">;

export async function createInquiry(
  draft: InquiryDraft,
): Promise<QueryResult<Inquiry>> {
  try {
    const { data, error } = await supabase
      .from("inquiries")
      .insert({
        id: draft.id,
        client_name: draft.clientName,
        contact_person: draft.contactPerson,
        phone: draft.phone,
        email: draft.email,
        contact_channel: draft.contactChannel,
        requirement_notes: draft.requirementNotes,
        created_date: draft.createdDate,
        status: draft.status,
        converted_project_id: draft.convertedProjectId ?? null,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToInquiryBare(data as InquiryRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateInquiry(
  id: string,
  patch: Partial<InquiryDraft>,
): Promise<QueryResult<Inquiry>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.clientName !== undefined) dbPatch.client_name = patch.clientName;
    if (patch.contactPerson !== undefined)
      dbPatch.contact_person = patch.contactPerson;
    if (patch.phone !== undefined) dbPatch.phone = patch.phone;
    if (patch.email !== undefined) dbPatch.email = patch.email;
    if (patch.contactChannel !== undefined)
      dbPatch.contact_channel = patch.contactChannel;
    if (patch.requirementNotes !== undefined)
      dbPatch.requirement_notes = patch.requirementNotes;
    if (patch.createdDate !== undefined)
      dbPatch.created_date = patch.createdDate;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.convertedProjectId !== undefined)
      dbPatch.converted_project_id = patch.convertedProjectId ?? null;

    const { data, error } = await supabase
      .from("inquiries")
      .update(dbPatch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToInquiryBare(data as InquiryRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteInquiry(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("inquiries").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function addSiteVisit(
  inquiryId: string,
  visit: { date: string; notes: string },
): Promise<QueryResult<SiteVisit>> {
  try {
    const { data, error } = await supabase
      .from("site_visits")
      .insert({
        inquiry_id: inquiryId,
        visit_date: visit.date,
        notes: visit.notes,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    const r = data as SiteVisitRow;
    return ok(rowToSiteVisit(r));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteSiteVisit(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("site_visits").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// ID generation helper.  Mirrors the seed-data pattern (INQ-###).
// Kept in this file because it's tied to inquiries only.
// ---------------------------------------------------------------------------

/**
 * Returns the next "INQ-###" id by scanning existing ids.  Not race-safe
 * under heavy concurrency (two parallel calls could return the same id),
 * but the UI is single-admin, so a follow-up createInquiry() that fails
 * the unique-PK check is the user's signal to retry with a refreshed id.
 */
export async function nextInquiryId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase
      .from("inquiries")
      .select("id");
    if (error) return { data: null, error: { message: error.message } };

    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^INQ-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`INQ-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// Re-export iso helpers so this file is self-contained for the few callers
// that only import from "./inquiries".
export { dec, isoDate, isoTimestamp };
