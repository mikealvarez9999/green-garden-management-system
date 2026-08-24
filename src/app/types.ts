// ─── Shared Types — Green Garden Agricultural Co. Management System ──────────
// Rebuilt against SRS v2.0. Entity model: Inquiry -> Quotation -> Project -> everything else.

export type InquiryStatus = "open" | "won" | "lost";

export interface SiteVisit {
  id: string;
  date: string;
  notes: string;
}

export interface QuotationLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export interface QuotationVersion {
  id?: string;
  version: number;
  createdDate: string;
  lineItems: QuotationLineItem[];
  termsNotes: string;
  status: "draft" | "sent" | "accepted" | "rejected";

  // ---- Editable placeholders (mirrors {{...}} tokens in the .docx templates) ----
  /** Override the recipient name (defaults to inquiry.clientName). */
  recipient?: string;
  /** Address line 1 — printed above the "To:" block. */
  addressLine1?: string;
  /** Address line 2 — printed under addressLine1. */
  addressLine2?: string;
  /** Subject override (defaults to a fixed template-specific string). */
  subject?: string;
  /** Bullet point 1 (terms / conditions). */
  point1?: string;
  /** Bullet point 2. */
  point2?: string;
  /** Bullet point 3. */
  point3?: string;
  /** Amount in words (override; otherwise auto-computed from grand total). */
  amountInWords?: string;
  /** Optional base64 data URL of a signature image (for the sign.jpg placeholder). */
  signatureImageDataUrl?: string;
};

export interface Quotation {
  id: string;
  inquiryId: string;
  template: "landscaping" | "maintenance" | "rental" | "consultancy";
  versions: QuotationVersion[]; // last item = current/live version
}

export interface Inquiry {
  id: string;
  clientName: string;
  contactPerson: string;
  phone: string;
  email: string;
  contactChannel: "phone" | "email" | "referral";
  requirementNotes: string;
  createdDate: string;
  status: InquiryStatus;
  siteVisits: SiteVisit[];
  quotationIds: string[];
  convertedProjectId?: string;
}

export type BillingType = "one-time" | "recurring";

export interface Milestone {
  id: string;
  label: string;
  percentage: number;
  status: "pending" | "invoiced" | "paid";
}

export type ProjectStatus = "planning" | "in-progress" | "completed";

export interface Project {
  id: string;
  name: string;
  client: string;
  location: string;
  billingType: BillingType;
  status: ProjectStatus;
  progress: number;
  contractValue: number;
  monthlyRate?: number; // for recurring
  supervisor: string;
  startDate: string;
  sourceInquiryId: string;
  sourceQuotationId: string;
  milestones: Milestone[]; // only for one-time
  clientPO?: {
    poNumber: string;
    date: string;
    fileAttached: boolean;
  };
}

export interface ProcurementRequest {
  id: string;
  projectId: string;
  materials: { name: string; quantity: string }[];
  date: string;
  status: "pending" | "ordered" | "fulfilled";
}

export interface SupplierPO {
  id: string;
  procurementRequestId: string;
  supplierId: string;
  items: { name: string; quantity: string }[];
  cost: number;
  date: string;
  status: "ordered" | "partially-received" | "received" | "cancelled";
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  categories: string[];
}

export interface InventoryTransaction {
  id: string;
  itemId: string;
  type: "addition" | "deduction" | "adjustment";
  quantity: number;
  date: string;
  reason: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  reorderLevel: number;
  transactions: InventoryTransaction[];
}

export interface LabourAssignment {
  id: string;
  projectId: string;
  workerType: string;
  count: number;
  date: string;
}

export type InvoiceType = "milestone" | "recurring";
export type InvoiceStatus = "unpaid" | "partially-paid" | "paid";

export interface AdHocLineItem {
  id: string;
  description: string;
  amount: number;
}

export interface Payment {
  id: string;
  amount: number;
  date: string;
}

export interface Invoice {
  id: string;
  projectId: string;
  type: InvoiceType;
  milestoneId?: string; // if type = milestone
  billingPeriod?: string; // if type = recurring, e.g. "July 2026"
  baseAmount: number;
  adHocLineItems: AdHocLineItem[];
  totalAmount: number;
  status: InvoiceStatus;
  payments: Payment[];
  issueDate: string;
}

export interface MushakChalan {
  id: string;
  date: string;
  clientName: string;
  /** Optional — shown on the printed chalan as BIN/TIN. Not yet stored in DB. */
  clientTin?: string;
  description: string;
  amount: number;
  vatAmount: number;
  /** Optional override; falls back to the auto-computed English words. */
  amountInWords?: string;
  /** Optional — name of the bank + branch the deposit was made to. */
  bankBranch?: string;
  /** Optional — defaults to `date` when omitted. */
  depositDate?: string;
}
