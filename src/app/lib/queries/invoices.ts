// =============================================================================
// src/app/lib/queries/invoices.ts
//
// Maps `invoices`, `invoice_ad_hoc_line_items`, and `invoice_payments`
// to the Invoice + AdHocLineItem + Payment shapes.  Invoices hydrate
// with both children in a single list pass.
// =============================================================================

import type {
  AdHocLineItem,
  Invoice,
  InvoiceStatus,
  InvoiceType,
  Payment,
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

type InvoiceRow = {
  id: string;
  project_id: string;
  type: InvoiceType;
  milestone_id: string | null;
  billing_period: string | null;
  base_amount: string | number;
  total_amount: string | number;
  status: InvoiceStatus;
  issue_date: string;
  created_at: string;
  updated_at: string;
};

type AdHocRow = {
  id: string;
  invoice_id: string;
  description: string;
  amount: string | number;
  created_at: string;
  updated_at: string;
};

type PaymentRow = {
  id: string;
  invoice_id: string;
  amount: string | number;
  payment_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToAdHoc(r: AdHocRow): AdHocLineItem {
  return {
    id: r.id,
    description: r.description,
    amount: dec(r.amount),
  };
}

function rowToPayment(r: PaymentRow): Payment {
  return {
    id: r.id,
    amount: dec(r.amount),
    date: isoDate(r.payment_date),
  };
}

function rowToInvoice(
  r: InvoiceRow,
  adHoc: AdHocLineItem[] = [],
  payments: Payment[] = [],
): Invoice {
  const inv: Invoice = {
    id: r.id,
    projectId: r.project_id,
    type: r.type,
    baseAmount: dec(r.base_amount),
    adHocLineItems: adHoc,
    totalAmount: dec(r.total_amount),
    status: r.status,
    payments,
    issueDate: isoDate(r.issue_date),
  };
  if (r.milestone_id) inv.milestoneId = r.milestone_id;
  if (r.billing_period) inv.billingPeriod = r.billing_period;
  return inv;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listInvoices(): Promise<QueryResult<Invoice[]>> {
  try {
    const [invs, ahs, pays] = await Promise.all([
      supabase.from("invoices").select("*"),
      supabase.from("invoice_ad_hoc_line_items").select("*"),
      supabase.from("invoice_payments").select("*"),
    ]);
    if (invs.error)
      return { data: null, error: { message: invs.error.message } };
    if (ahs.error)
      return { data: null, error: { message: ahs.error.message } };
    if (pays.error)
      return { data: null, error: { message: pays.error.message } };

    const adHocByInvoice = new Map<string, AdHocLineItem[]>();
    for (const r of (ahs.data ?? []) as AdHocRow[]) {
      const arr = adHocByInvoice.get(r.invoice_id) ?? [];
      arr.push(rowToAdHoc(r));
      adHocByInvoice.set(r.invoice_id, arr);
    }

    const paysByInvoice = new Map<string, Payment[]>();
    for (const r of (pays.data ?? []) as PaymentRow[]) {
      const arr = paysByInvoice.get(r.invoice_id) ?? [];
      arr.push(rowToPayment(r));
      paysByInvoice.set(r.invoice_id, arr);
    }
    for (const arr of paysByInvoice.values()) {
      arr.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    }

    return ok(
      ((invs.data ?? []) as InvoiceRow[]).map((r) =>
        rowToInvoice(
          r,
          adHocByInvoice.get(r.id) ?? [],
          paysByInvoice.get(r.id) ?? [],
        ),
      ),
    );
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function getInvoice(
  id: string,
): Promise<QueryResult<Invoice>> {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return { data: null, error: { message: error.message } };

    const [ahRes, pRes] = await Promise.all([
      supabase.from("invoice_ad_hoc_line_items").select("*").eq("invoice_id", id),
      supabase.from("invoice_payments").select("*").eq("invoice_id", id),
    ]);
    if (ahRes.error)
      return { data: null, error: { message: ahRes.error.message } };
    if (pRes.error)
      return { data: null, error: { message: pRes.error.message } };

    const inv = rowToInvoice(
      data as InvoiceRow,
      ((ahRes.data ?? []) as AdHocRow[]).map(rowToAdHoc),
      ((pRes.data ?? []) as PaymentRow[]).map(rowToPayment),
    );
    return ok(inv);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type InvoiceDraft = Omit<Invoice, "id" | "adHocLineItems" | "payments"> & {
  adHocLineItems?: Omit<AdHocLineItem, "id">[];
  payments?: Omit<Payment, "id">[];
};

export async function createInvoice(
  draft: InvoiceDraft & { id?: string },
): Promise<QueryResult<Invoice>> {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .insert({
        id: draft.id ?? "",
        project_id: draft.projectId,
        type: draft.type,
        milestone_id: draft.milestoneId ?? null,
        billing_period: draft.billingPeriod ?? null,
        base_amount: draft.baseAmount,
        total_amount: draft.totalAmount,
        status: draft.status,
        issue_date: draft.issueDate,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    const invRow = data as InvoiceRow;

    const adHocs: AdHocLineItem[] = [];
    if (draft.adHocLineItems && draft.adHocLineItems.length > 0) {
      const { data: ahData, error: ahErr } = await supabase
        .from("invoice_ad_hoc_line_items")
        .insert(
          draft.adHocLineItems.map((a) => ({
            invoice_id: invRow.id,
            description: a.description,
            amount: a.amount,
          })),
        )
        .select("*");
      if (ahErr) {
        await supabase.from("invoices").delete().eq("id", invRow.id);
        return { data: null, error: { message: ahErr.message } };
      }
      adHocs.push(...((ahData ?? []) as AdHocRow[]).map(rowToAdHoc));
    }

    const payments: Payment[] = [];
    if (draft.payments && draft.payments.length > 0) {
      const { data: pData, error: pErr } = await supabase
        .from("invoice_payments")
        .insert(
          draft.payments.map((p) => ({
            invoice_id: invRow.id,
            amount: p.amount,
            payment_date: p.date,
          })),
        )
        .select("*");
      if (pErr) {
        await supabase.from("invoices").delete().eq("id", invRow.id);
        return { data: null, error: { message: pErr.message } };
      }
      payments.push(...((pData ?? []) as PaymentRow[]).map(rowToPayment));
    }

    return ok(rowToInvoice(invRow, adHocs, payments));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function nextInvoiceId(): Promise<QueryResult<string>> {
  try {
    const { data, error } = await supabase.from("invoices").select("id");
    if (error) return { data: null, error: { message: error.message } };
    const ids = (data ?? []).map((r) => r.id as string);
    const maxN = ids.reduce((max, id) => {
      const m = /^INVC-(\d+)$/.exec(id);
      const n = m ? parseInt(m[1], 10) : 0;
      return n > max ? n : max;
    }, 0);
    return ok(`INVC-${String(maxN + 1).padStart(3, "0")}`);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function updateInvoice(
  id: string,
  patch: Partial<InvoiceDraft>,
): Promise<QueryResult<Invoice>> {
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.projectId !== undefined) dbPatch.project_id = patch.projectId;
    if (patch.type !== undefined) dbPatch.type = patch.type;
    if (patch.milestoneId !== undefined)
      dbPatch.milestone_id = patch.milestoneId ?? null;
    if (patch.billingPeriod !== undefined)
      dbPatch.billing_period = patch.billingPeriod ?? null;
    if (patch.baseAmount !== undefined) dbPatch.base_amount = patch.baseAmount;
    if (patch.totalAmount !== undefined)
      dbPatch.total_amount = patch.totalAmount;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.issueDate !== undefined) dbPatch.issue_date = patch.issueDate;

    const { error } = await supabase
      .from("invoices")
      .update(dbPatch)
      .eq("id", id);
    if (error) return { data: null, error: { message: error.message } };

    return await getInvoice(id);
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function addPayment(
  invoiceId: string,
  payment: { amount: number; date: string },
): Promise<QueryResult<Payment>> {
  try {
    if (!Number.isFinite(payment.amount) || payment.amount <= 0) {
      return { data: null, error: { message: "Payment amount must be greater than 0." } };
    }
    // Fetch invoice and existing payments to validate remaining balance
    const { data: invData, error: invErr } = await supabase
      .from("invoices")
      .select("total_amount")
      .eq("id", invoiceId)
      .single();
    if (invErr) return { data: null, error: { message: invErr.message } };
    const total = dec((invData as { total_amount: string | number }).total_amount);
    const { data: paysData, error: paysErr } = await supabase
      .from("invoice_payments")
      .select("amount")
      .eq("invoice_id", invoiceId);
    if (paysErr) return { data: null, error: { message: paysErr.message } };
    const paid = ((paysData ?? []) as { amount: string | number }[]).reduce((s, r) => s + dec(r.amount), 0);
    const remaining = total - paid;
    if (payment.amount - remaining > 0.01) {
      return { data: null, error: { message: `Payment exceeds remaining balance of ${remaining.toFixed(2)}.` } };
    }

    const { data, error } = await supabase
      .from("invoice_payments")
      .insert({
        invoice_id: invoiceId,
        amount: payment.amount,
        payment_date: payment.date,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };

    // Update invoice status based on new total paid
    const newPaid = paid + payment.amount;
    let newStatus: InvoiceStatus = "unpaid";
    if (newPaid >= total - 0.01) newStatus = "paid";
    else if (newPaid > 0.01) newStatus = "partially-paid";
    await supabase.from("invoices").update({ status: newStatus }).eq("id", invoiceId);

    return ok(rowToPayment(data as PaymentRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function addAdHocLineItem(
  invoiceId: string,
  item: { description: string; amount: number },
): Promise<QueryResult<AdHocLineItem>> {
  try {
    const { data, error } = await supabase
      .from("invoice_ad_hoc_line_items")
      .insert({
        invoice_id: invoiceId,
        description: item.description,
        amount: item.amount,
      })
      .select("*")
      .single();
    if (error) return { data: null, error: { message: error.message } };
    return ok(rowToAdHoc(data as AdHocRow));
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export async function deleteInvoice(
  id: string,
): Promise<QueryResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (error) return { data: null, error: { message: error.message } };
    return ok({ id });
  } catch (e) {
    return { data: null, error: asError(e) };
  }
}

export { dec, isoDate };