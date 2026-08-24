// =============================================================================
// src/app/lib/queries/quotations.ts
//
// Maps `quotations`, `quotation_versions`, `quotation_line_items` to the
// Quotation shape in src/app/types.ts.
//
// Hydration rule: every Quotation returns all its versions (ordered by
// `version` desc) and every version's line items.  List queries return
// bare quotations (versions=[]); getQuotation() returns the full tree.
// =============================================================================

import type {
  Quotation,
  QuotationLineItem,
  QuotationVersion,
} from "../../types";
import { asError, dec, ok, supabase, type QueryResult } from "./_shared";

// ---------------------------------------------------------------------------
// Row shapes
// ---------------------------------------------------------------------------

type QuotationRow = {
  id: string;
  inquiry_id: string;
  template: "landscaping" | "maintenance" | "rental" | "consultancy";
  created_at: string;
  updated_at: string;
};

type QuotationVersionRow = {
  id: string;
  quotation_id: string;
  version: number;
  created_date: string;
  terms_notes: string;
  status: "draft" | "sent" | "accepted" | "rejected";
  recipient: string | null;
  address_line1: string | null;
  address_line2: string | null;
  subject: string | null;
  point1: string | null;
  point2: string | null;
  point3: string | null;
  amount_in_words: string | null;
  signature_image_data_url: string | null;
  created_at: string;
  updated_at: string;
};

type QuotationLineItemRow = {
  id: string;
  version_id: string;
  description: string;
  quantity: string | number;
  rate: string | number;
  amount: string | number;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToLineItem(r: QuotationLineItemRow): QuotationLineItem {
  return {
    id: r.id,
    description: r.description,
    quantity: dec(r.quantity),
    rate: dec(r.rate),
  };
}

function rowToVersion(
  r: QuotationVersionRow,
  items: QuotationLineItem[] = [],
): QuotationVersion {
  return {
    id: r.id,
    version: r.version,
    createdDate: r.created_date.slice(0, 10),
    lineItems: items,
    termsNotes: r.terms_notes,
    status: r.status,
    recipient: r.recipient ?? undefined,
    addressLine1: r.address_line1 ?? undefined,
    addressLine2: r.address_line2 ?? undefined,
    subject: r.subject ?? undefined,
    point1: r.point1 ?? undefined,
    point2: r.point2 ?? undefined,
    point3: r.point3 ?? undefined,
    amountInWords: r.amount_in_words ?? undefined,
    signatureImageDataUrl: r.signature_image_data_url ?? undefined,
  };
}

function rowToQuotation(
  r: QuotationRow,
  versions: QuotationVersion[] = [],
): Quotation {
  return {
    id: r.id,
    inquiryId: r.inquiry_id,
    template: r.template,
    versions,
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * List every quotation with its versions and line items pre-loaded.
 * The data set is small (single admin) so we don't paginate.
 *
 * Internally we issue three queries and stitch the results in memory.
 * If the data set grows past ~50 quotations you should switch to an
 * RPC function that returns the joined shape in one round-trip.
 */
export async function listQuotations(): Promise<QueryResult<Quotation[]>> {
  try {
    const [qRes, vRes, liRes] = await Promise.all([
      supabase.from("quotations").select("*"),
      supabase.from("quotation_versions").select("*"),
      supabase.from("quotation_line_items").select("*"),
    ]);
    if (qRes.error) return { data: null, error: { message: qRes.error.message } };
    if (vRes.error) return { data: null, error: { message: vRes.error.message } };
    if (liRes.error) return { data: null, error: { message: liRes.error.message } };

    const versions = (vRes.data ?? []) as QuotationVersionRow[];
    const lineItems = (liRes.data ?? []) as QuotationLineItemRow[];

    const itemsByVersion = new Map<string, QuotationLineItem[]>();
    for (const li of lineItems) {
      const arr = itemsByVersion.get(li.version_id) ?? [];
      arr.push(rowToLineItem(li));
      itemsByVersion.set(li.version_id, arr);
    }

    const versionsByQuotation = new Map<string, QuotationVersion[]>();
    // Sort versions asc so that last item = live/current per types.ts contract
    for (const v of versions) {
      const mapped = rowToVersion(v, itemsByVersion.get(v.id) ?? []);
      const arr = versionsByQuotation.get(v.quotation_id) ?? [];
      arr.push(mapped);
      versionsByQuotation.set(v.quotation_id, arr);
    }
    for (const arr of versionsByQuotation.values()) {
      arr.sort((a, b) => a.version - b.version);
    }

    const qs = (qRes.data ?? []) as QuotationRow[];
    return ok(qs.map((q) => rowToQuotation(q, versionsByQuotation.get(q.id) ?? [])));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getQuotation(
  id: string,
): Promise<QueryResult<Quotation>> {
  try {
    const { data, error } = await supabase
      .from("quotations")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const { data: vs, error: vErr } = await supabase
      .from("quotation_versions")
      .select("*")
      .eq("quotation_id", id)
      .order("version", { ascending: true });
    if (vErr) return { data: null, error: { message: vErr.message } };

    const versionRows = (vs ?? []) as QuotationVersionRow[];
    const versionIds = versionRows.map((v) => v.id);
    let itemsByVersion = new Map<string, QuotationLineItem[]>();
    if (versionIds.length > 0) {
      const { data: lis, error: liErr } = await supabase
        .from("quotation_line_items")
        .select("*")
        .in("version_id", versionIds);
      if (liErr) return { data: null, error: { message: liErr.message } };
      for (const li of (lis ?? []) as QuotationLineItemRow[]) {
        const arr = itemsByVersion.get(li.version_id) ?? [];
        arr.push(rowToLineItem(li));
        itemsByVersion.set(li.version_id, arr);
      }
    }

    const versions = versionRows.map((v) => rowToVersion(v, itemsByVersion.get(v.id) ?? []));
    return ok(rowToQuotation(data as QuotationRow, versions));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createQuotation(
  draft: {
    id: string;
    inquiryId: string;
    template: Quotation["template"];
    initialVersion?: {
      version: number;
      createdDate: string;
      termsNotes: string;
      status?: QuotationVersion["status"];
      lineItems: { description: string; quantity: number; rate: number }[];
    };
  },
): Promise<QueryResult<Quotation>> {
  try {
    const { data, error } = await supabase
      .from("quotations")
      .insert({
        id: draft.id,
        inquiry_id: draft.inquiryId,
        template: draft.template,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const qRow = data as QuotationRow;
    if (!draft.initialVersion) {
      return ok(rowToQuotation(qRow, []));
    }

    const { data: vData, error: vErr } = await supabase
      .from("quotation_versions")
      .insert({
        quotation_id: qRow.id,
        version: draft.initialVersion.version,
        created_date: draft.initialVersion.createdDate,
        terms_notes: draft.initialVersion.termsNotes,
        status: draft.initialVersion.status ?? "draft",
      })
      .select("*")
      .single();
    if (vErr) return { data: null, error: { message: vErr.message } };

    const vRow = vData as QuotationVersionRow;
    let items: QuotationLineItem[] = [];
    if (draft.initialVersion.lineItems.length > 0) {
      const { data: liData, error: liErr } = await supabase
        .from("quotation_line_items")
        .insert(
          draft.initialVersion.lineItems.map((li) => ({
            version_id: vRow.id,
            description: li.description,
            quantity: li.quantity,
            rate: li.rate,
            amount: li.quantity * li.rate,
          })),
        )
        .select("*");
      if (liErr) return { data: null, error: { message: liErr.message } };
      items = ((liData ?? []) as QuotationLineItemRow[]).map(rowToLineItem);
    }

    return ok(
      rowToQuotation(qRow, [rowToVersion(vRow, items)]),
    );
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

/**
 * Add a new version to an existing quotation.  Caller is responsible for
 * computing the next `version` number (typically max(existing)+1).
 */
export async function addQuotationVersion(
  quotationId: string,
  version: {
    version: number;
    createdDate: string;
    termsNotes: string;
    status?: QuotationVersion["status"];
    lineItems: { description: string; quantity: number; rate: number }[];
  },
): Promise<QueryResult<QuotationVersion>> {
  try {
    const { data: vData, error: vErr } = await supabase
      .from("quotation_versions")
      .insert({
        quotation_id: quotationId,
        version: version.version,
        created_date: version.createdDate,
        terms_notes: version.termsNotes,
        status: version.status ?? "draft",
      })
      .select("*")
      .single();
    if (vErr) return { data: null, error: { message: vErr.message } };
    const vRow = vData as QuotationVersionRow;

    let items: QuotationLineItem[] = [];
    if (version.lineItems.length > 0) {
      const { data: liData, error: liErr } = await supabase
        .from("quotation_line_items")
        .insert(
          version.lineItems.map((li) => ({
            version_id: vRow.id,
            description: li.description,
            quantity: li.quantity,
            rate: li.rate,
            amount: li.quantity * li.rate,
          })),
        )
        .select("*");
      if (liErr) return { data: null, error: { message: liErr.message } };
      items = ((liData ?? []) as QuotationLineItemRow[]).map(rowToLineItem);
    }
    return ok(rowToVersion(vRow, items));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateQuotationStatus(
  versionId: string,
  status: QuotationVersion["status"],
): Promise<QueryResult<QuotationVersion>> {
  try {
    const { data, error } = await supabase
      .from("quotation_versions")
      .update({ status })
      .eq("id", versionId)
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToVersion(data as QuotationVersionRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateQuotationVersion(
  versionId: string,
  patch: {
    termsNotes?: string;
    status?: QuotationVersion["status"];
    recipient?: string;
    addressLine1?: string;
    addressLine2?: string;
    subject?: string;
    point1?: string;
    point2?: string;
    point3?: string;
    amountInWords?: string;
    signatureImageDataUrl?: string;
    lineItems?: { description: string; quantity: number; rate: number }[];
  },
): Promise<QueryResult<QuotationVersion>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.termsNotes !== undefined) dbPatch.terms_notes = patch.termsNotes;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.recipient !== undefined) dbPatch.recipient = patch.recipient || null;
    if (patch.addressLine1 !== undefined) dbPatch.address_line1 = patch.addressLine1 || null;
    if (patch.addressLine2 !== undefined) dbPatch.address_line2 = patch.addressLine2 || null;
    if (patch.subject !== undefined) dbPatch.subject = patch.subject || null;
    if (patch.point1 !== undefined) dbPatch.point1 = patch.point1 || null;
    if (patch.point2 !== undefined) dbPatch.point2 = patch.point2 || null;
    if (patch.point3 !== undefined) dbPatch.point3 = patch.point3 || null;
    if (patch.amountInWords !== undefined) dbPatch.amount_in_words = patch.amountInWords || null;
    if (patch.signatureImageDataUrl !== undefined)
      dbPatch.signature_image_data_url = patch.signatureImageDataUrl || null;

    let vRow: QuotationVersionRow | null = null;
    if (Object.keys(dbPatch).length > 0) {
      const { data, error } = await supabase
        .from("quotation_versions")
        .update(dbPatch)
        .eq("id", versionId)
        .select("*")
        .single();
      if (error) {
        // If extras columns don't exist yet (migration not applied), retry without them
        if (error.message.includes("column") && Object.keys(dbPatch).some((k) => ["recipient","address_line1","address_line2","subject","point1","point2","point3","amount_in_words","signature_image_data_url"].includes(k))) {
          const fallbackPatch: Record<string, unknown> = {};
          if (patch.termsNotes !== undefined) fallbackPatch.terms_notes = patch.termsNotes;
          if (patch.status !== undefined) fallbackPatch.status = patch.status;
          const { data: fbData, error: fbErr } = await supabase
            .from("quotation_versions")
            .update(fallbackPatch)
            .eq("id", versionId)
            .select("*")
            .single();
          if (fbErr) return { data: null, error: { message: fbErr.message } };
          vRow = fbData as QuotationVersionRow;
        } else {
          return { data: null, error: { message: error.message } };
        }
      } else {
        vRow = data as QuotationVersionRow;
      }
    } else {
      const { data, error } = await supabase.from("quotation_versions").select("*").eq("id", versionId).single();
      if (error) return { data: null, error: { message: error.message } };
      vRow = data as QuotationVersionRow;
    }

    if (patch.lineItems !== undefined) {
      const { error: delErr } = await supabase.from("quotation_line_items").delete().eq("version_id", versionId);
      if (delErr) return { data: null, error: { message: delErr.message } };
      if (patch.lineItems.length > 0) {
        const { error: insErr } = await supabase.from("quotation_line_items").insert(
          patch.lineItems.map((li) => ({
            version_id: versionId,
            description: li.description,
            quantity: li.quantity,
            rate: li.rate,
            amount: li.quantity * li.rate,
          })),
        );
        if (insErr) return { data: null, error: { message: insErr.message } };
      }
    }

    const { data: itemsData } = await supabase.from("quotation_line_items").select("*").eq("version_id", versionId);
    const items = ((itemsData ?? []) as QuotationLineItemRow[]).map(rowToLineItem);
    return ok(rowToVersion(vRow!, items));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function nextQuotationId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase.from("quotations").select("id");
    if (error) return { data: null, error: { message: error.message } };
    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^QUO-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`QUO-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteQuotation(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("quotations").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec };