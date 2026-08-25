import { useState } from "react";
import {
  Plus, Search, Phone, Mail, Link2, Calendar, FileText, ChevronRight,
  MapPin, Trash2, Download, History, CheckCircle2, XCircle, ArrowRight,
} from "lucide-react";
import { AppBackBar, EmptyState, StatusPill, ModalShell, type AppTab } from "./components/AppChrome";
import { useResource, mutateResource } from "./lib/useResource";
import { exportDocument } from "./lib/docExport";
import { getTemplate, TEMPLATES } from "./lib/templates";
import {
  listInquiries, createInquiry, addSiteVisit, updateInquiry, nextInquiryId,
  listQuotations, updateQuotationVersion, addQuotationVersion, updateQuotationStatus, nextQuotationId,
} from "./lib/queries";
import type { Inquiry, Quotation, QuotationLineItem, QuotationVersion, InquiryStatus } from "./types";

type Route = "list" | "detail" | "new" | "quotation-builder" | "quotation-preview" | "quotation-history";

const fmtBDT = (n: number) => `৳${n.toLocaleString("en-BD")}`;

function statusTone(status: InquiryStatus) {
  if (status === "won") return "green";
  if (status === "lost") return "grey";
  return "amber";
}

export function InquiryModule({
  activeTab, setActiveTab, onProfileClick, onConvertToProject, onCreateQuotation,
}: {
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
  onConvertToProject: (inquiryId: string, quotationId: string) => void;
  onCreateQuotation: (
    inquiryId: string,
    template: Quotation["template"],
    lineItems: { description: string; quantity: number; rate: number }[],
    termsNotes: string,
  ) => Promise<{ ok: boolean; message?: string; id?: string }>;
}) {
  // Server-backed resources, shared with the rest of the app.
  const inquiriesR = useResource("inquiries", listInquiries);
  const quotationsR = useResource("quotations", listQuotations);

  const [route, setRoute] = useState<Route>("list");
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [selectedQuotationId, setSelectedQuotationId] = useState<string | null>(null);
  const [showSiteVisitModal, setShowSiteVisitModal] = useState(false);
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const inquiries = inquiriesR.data;
  const quotations = quotationsR.data;

  const selectedInquiry = inquiries.find((i) => i.id === selectedInquiryId) || null;
  const inquiryQuotations = (id: string) => quotations.filter((q) => q.inquiryId === id);
  const selectedQuotation = quotations.find((q) => q.id === selectedQuotationId) || null;

  const goDetail = (id: string) => { setSelectedInquiryId(id); setRoute("detail"); };

  async function handleCreateInquiry(
    data: Omit<Inquiry, "id" | "createdDate" | "status" | "siteVisits" | "quotationIds" | "convertedProjectId">,
  ) {
    setSubmitError(null);
    setSubmitting(true);
    const idRes = await nextInquiryId();
    if (idRes.error || !idRes.data) {
      setSubmitError(idRes.error?.message ?? "Could not generate inquiry ID.");
      setSubmitting(false);
      return;
    }
    const id = idRes.data;
    const res = await createInquiry({
      ...data,
      id,
      createdDate: new Date().toISOString().slice(0, 10),
      status: "open",
    });
    setSubmitting(false);
    if (res.error || !res.data) {
      setSubmitError(res.error?.message ?? "Could not create inquiry.");
      return;
    }
    await inquiriesR.refresh();
    goDetail(id);
  }

  async function handleAddSiteVisit(notes: string, date: string) {
    if (!selectedInquiryId) return;
    setSubmitError(null);
    setSubmitting(true);
    const res = await addSiteVisit(selectedInquiryId, { date, notes });
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    await inquiriesR.refresh();
    setShowSiteVisitModal(false);
  }

  async function handleCreateQuotation(template: Quotation["template"]) {
    if (!selectedInquiryId) return;
    setSubmitError(null);
    setSubmitting(true);
    const res = await onCreateQuotation(selectedInquiryId, template, [], "");
    setSubmitting(false);
    if (!res.ok || !res.id) {
      setSubmitError(res.message ?? "Could not create quotation.");
      return;
    }
    await quotationsR.refresh();
    setSelectedQuotationId(res.id);
    setRoute("quotation-builder");
  }

  async function handleSaveLineItems(
    items: QuotationLineItem[],
    termsNotes: string,
    extras?: Partial<Pick<QuotationVersion,
      | "recipient" | "addressLine1" | "addressLine2" | "subject"
      | "point1" | "point2" | "point3" | "amountInWords" | "signatureImageDataUrl"
    >>,
  ) {
    if (!selectedQuotationId || !selectedQuotation) return;
    const live = selectedQuotation.versions[selectedQuotation.versions.length - 1];
    if (!live.id) {
      setSubmitError("Could not save: version ID missing. Please refresh.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const res = await updateQuotationVersion(live.id, {
      termsNotes,
      recipient: extras?.recipient,
      addressLine1: extras?.addressLine1,
      addressLine2: extras?.addressLine2,
      subject: extras?.subject,
      point1: extras?.point1,
      point2: extras?.point2,
      point3: extras?.point3,
      amountInWords: extras?.amountInWords,
      signatureImageDataUrl: extras?.signatureImageDataUrl,
      lineItems: items.map((it) => ({ description: it.description, quantity: it.quantity, rate: it.rate })),
    });
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    await quotationsR.refresh();
    setRoute("quotation-preview");
  }

  async function handleReviseQuotation() {
    if (!selectedQuotationId || !selectedQuotation) return;
    const last = selectedQuotation.versions[selectedQuotation.versions.length - 1];
    setSubmitting(true);
    setSubmitError(null);
    const res = await addQuotationVersion(selectedQuotationId, {
      version: last.version + 1,
      createdDate: new Date().toISOString().slice(0, 10),
      termsNotes: last.termsNotes,
      status: "draft",
      lineItems: last.lineItems.map((li) => ({ description: li.description, quantity: li.quantity, rate: li.rate })),
    });
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    // Also copy extras if present
    if (last.id && (last.recipient || last.addressLine1 || last.point1 || last.amountInWords || last.signatureImageDataUrl)) {
      await updateQuotationVersion(res.data!.id!, {
        recipient: last.recipient,
        addressLine1: last.addressLine1,
        addressLine2: last.addressLine2,
        subject: last.subject,
        point1: last.point1,
        point2: last.point2,
        point3: last.point3,
        amountInWords: last.amountInWords,
        signatureImageDataUrl: last.signatureImageDataUrl,
      });
    }
    await quotationsR.refresh();
    // After refresh, the new version is the last one
    const refreshed = quotationsR.data.find((q) => q.id === selectedQuotationId);
    const newLive = refreshed?.versions[refreshed.versions.length - 1];
    if (newLive) {
      // Keep selected quotation pointed at the new version count
      setSelectedQuotationId(selectedQuotationId);
    }
    setRoute("quotation-builder");
  }

  async function handleMarkQuotationOutcome(outcome: "accepted" | "rejected") {
    if (!selectedQuotationId || !selectedQuotation) return;
    const live = selectedQuotation.versions[selectedQuotation.versions.length - 1];
    if (!live.id) {
      setSubmitError("Could not update status: version ID missing.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const res = await updateQuotationStatus(live.id, outcome);
    if (res.error) {
      setSubmitError(res.error.message);
      setSubmitting(false);
      return;
    }
    if (outcome === "accepted" && selectedInquiryId) {
      const inqRes = await updateInquiry(selectedInquiryId, { status: "won" });
      if (inqRes.error) {
        setSubmitError(inqRes.error.message);
        setSubmitting(false);
        return;
      }
      await inquiriesR.refresh();
    } else if (outcome === "rejected" && selectedInquiryId) {
      await updateInquiry(selectedInquiryId, { status: "open" });
      await inquiriesR.refresh();
    }
    await quotationsR.refresh();
    setSubmitting(false);
  }

  // ── LIST ──────────────────────────────────────────────────────────────────
  if (route === "list") {
    const filtered = inquiries.filter((i) => i.clientName.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="flex flex-col h-full">
        <div className="bg-white border-b border-black/5 px-5 pt-12 pb-4 md:pt-6 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em]">Green Garden</p>
              <h1 className="text-[#1A2332] text-xl font-bold">Inquiries</h1>
            </div>
            <button onClick={() => setRoute("new")} className="w-10 h-10 rounded-xl bg-[#2E7D32] flex items-center justify-center text-white shadow-md shadow-[#2E7D32]/20 active:scale-95 transition-transform">
              <Plus size={20} />
            </button>
          </div>
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client name"
              className="w-full bg-[#F0F2F5] rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          {filtered.length === 0 ? (
            <EmptyState icon={<FileText size={24} />} title="No inquiries yet" message="Record a new client inquiry to get started — this is the first step before a quotation." />
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((inq) => (
                <button key={inq.id} onClick={() => goDetail(inq.id)} className="bg-white rounded-2xl p-4 border border-black/5 text-left flex items-center gap-3 hover:border-[#2E7D32]/30 transition-colors">
                  <div className="w-11 h-11 rounded-xl bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] font-bold text-sm shrink-0">
                    {inq.clientName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-bold text-[#1A2332] truncate">{inq.clientName}</p>
                      <StatusPill label={inq.status === "open" ? "Open" : inq.status === "won" ? "Won" : "Lost"} tone={statusTone(inq.status)} />
                    </div>
                    <p className="text-xs text-[#6B7280] truncate">{inq.requirementNotes}</p>
                    <p className="text-[10px] text-[#9CA3AF] mt-1">{inquiryQuotations(inq.id).length} quotation{inquiryQuotations(inq.id).length !== 1 ? "s" : ""} · {inq.createdDate}</p>
                  </div>
                  <ChevronRight size={18} className="text-[#9CA3AF] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── NEW INQUIRY ──────────────────────────────────────────────────────────
  if (route === "new") {
    return <NewInquiryForm onBack={() => setRoute("list")} onCreate={handleCreateInquiry} />;
  }

  // ── DETAIL ───────────────────────────────────────────────────────────────
  if (route === "detail" && selectedInquiry) {
    const qs = inquiryQuotations(selectedInquiry.id);
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selectedInquiry.clientName} onBack={() => setRoute("list")} />
        {submitError && (
          <div className="mx-5 mt-3 bg-[#FDECEA] rounded-xl px-3 py-2 text-[11px] font-bold text-[#D32F2F]" role="alert">
            {submitError}
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <StatusPill label={selectedInquiry.status === "open" ? "Open" : selectedInquiry.status === "won" ? "Won — Project Created" : "Lost"} tone={statusTone(selectedInquiry.status)} />
              <span className="text-[10px] text-[#9CA3AF]">{selectedInquiry.id}</span>
            </div>
            <div className="flex flex-col gap-2 text-xs text-[#374151]">
              <div className="flex items-center gap-2"><Phone size={14} className="text-[#9CA3AF]" /> {selectedInquiry.phone}</div>
              <div className="flex items-center gap-2"><Mail size={14} className="text-[#9CA3AF]" /> {selectedInquiry.email}</div>
              <div className="flex items-center gap-2"><Link2 size={14} className="text-[#9CA3AF]" /> Contact via {selectedInquiry.contactChannel}</div>
              <div className="flex items-center gap-2"><Calendar size={14} className="text-[#9CA3AF]" /> Received {selectedInquiry.createdDate}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <p className="text-xs font-bold text-[#1A2332] mb-2">Requirement Notes</p>
            <p className="text-xs text-[#6B7280] leading-relaxed">{selectedInquiry.requirementNotes}</p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-[#1A2332]">Site Visits</p>
              <button onClick={() => setShowSiteVisitModal(true)} className="text-[11px] font-bold text-[#2E7D32]">+ Add Visit</button>
            </div>
            {selectedInquiry.siteVisits.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">No site visits recorded.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {selectedInquiry.siteVisits.map((v) => (
                  <div key={v.id} className="bg-[#F7F8FA] rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <MapPin size={12} className="text-[#9CA3AF]" />
                      <span className="text-[11px] font-bold text-[#1A2332]">{v.date}</span>
                    </div>
                    <p className="text-xs text-[#6B7280]">{v.notes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-[#1A2332]">Quotations</p>
            </div>
            {qs.length === 0 ? (
              <p className="text-xs text-[#9CA3AF] mb-3">No quotation created yet.</p>
            ) : (
              <div className="flex flex-col gap-2 mb-3">
                {qs.map((q) => {
                  const live = q.versions[q.versions.length - 1];
                  return (
                    <button
                      key={q.id}
                      onClick={() => { setSelectedQuotationId(q.id); setRoute("quotation-preview"); }}
                      className="bg-[#F7F8FA] rounded-xl p-3 flex items-center justify-between text-left"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#1A2332]">{q.id} · v{live.version}</p>
                        <p className="text-[10px] text-[#9CA3AF] capitalize">{q.template} template · {live.status}</p>
                      </div>
                      <ChevronRight size={16} className="text-[#9CA3AF]" />
                    </button>
                  );
                })}
              </div>
            )}
            {selectedInquiry.status === "open" && (
              <QuotationTemplatePicker onPick={handleCreateQuotation} />
            )}
          </div>

          {selectedInquiry.status === "won" && !selectedInquiry.convertedProjectId && qs.some((q) => q.versions[q.versions.length - 1].status === "accepted") && (
            <button
              onClick={() => {
                const accepted = qs.find((q) => q.versions[q.versions.length - 1].status === "accepted");
                if (accepted) onConvertToProject(selectedInquiry.id, accepted.id);
              }}
              className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 flex items-center justify-center gap-2 font-bold text-sm shadow-md shadow-[#2E7D32]/20"
            >
              Convert to Project <ArrowRight size={16} />
            </button>
          )}
          {selectedInquiry.convertedProjectId && (
            <div className="bg-[#E8F5E9] rounded-xl p-3 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-[#2E7D32]" />
              <p className="text-xs font-bold text-[#2E7D32]">Converted to Project {selectedInquiry.convertedProjectId}</p>
            </div>
          )}
        </div>

        {showSiteVisitModal && (
          <SiteVisitModal onClose={() => setShowSiteVisitModal(false)} onSave={handleAddSiteVisit} />
        )}
      </div>
    );
  }

  // ── QUOTATION BUILDER ────────────────────────────────────────────────────
  if (route === "quotation-builder" && selectedQuotation) {
    const live = selectedQuotation.versions[selectedQuotation.versions.length - 1];
    return (
      <QuotationBuilderScreen
        quotationId={selectedQuotation.id}
        version={live.version}
        template={selectedQuotation.template}
        initialItems={live.lineItems}
        initialNotes={live.termsNotes}
        initialRecipient={live.recipient ?? selectedInquiry?.clientName ?? ""}
        initialAddressLine1={live.addressLine1 ?? ""}
        initialAddressLine2={live.addressLine2 ?? ""}
        initialPoint1={live.point1 ?? ""}
        initialPoint2={live.point2 ?? ""}
        initialPoint3={live.point3 ?? ""}
        initialAmountInWords={live.amountInWords ?? ""}
        initialSignatureImageDataUrl={live.signatureImageDataUrl}
        onBack={() => setRoute("detail")}
        onSave={handleSaveLineItems}
      />
    );
  }

  // ── QUOTATION PREVIEW ────────────────────────────────────────────────────
  if (route === "quotation-preview" && selectedQuotation && selectedInquiry) {
    return (
      <QuotationPreviewScreen
        inquiry={selectedInquiry}
        quotation={selectedQuotation}
        onBack={() => setRoute("detail")}
        onEdit={() => setRoute("quotation-builder")}
        onRevise={handleReviseQuotation}
        onHistory={() => setRoute("quotation-history")}
        onMarkOutcome={handleMarkQuotationOutcome}
      />
    );
  }

  // ── QUOTATION HISTORY ────────────────────────────────────────────────────
  if (route === "quotation-history" && selectedQuotation) {
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title="Version History" onBack={() => setRoute("quotation-preview")} />
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          <div className="flex flex-col gap-3">
            {[...selectedQuotation.versions].reverse().map((v) => {
              const total = v.lineItems.reduce((sum, li) => sum + li.quantity * li.rate, 0);
              return (
                <div key={v.version} className="bg-white rounded-2xl p-4 border border-black/5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-[#1A2332]">Version {v.version}</p>
                    <StatusPill label={v.status} tone={v.status === "accepted" ? "green" : v.status === "rejected" ? "red" : "grey"} />
                  </div>
                  <p className="text-[11px] text-[#9CA3AF] mb-2">{v.createdDate}</p>
                  <p className="text-sm font-bold text-[#2E7D32]">{fmtBDT(total)}</p>
                  {v.termsNotes && <p className="text-xs text-[#6B7280] mt-2">{v.termsNotes}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// ── Sub-components ────────────────────────────────────────────────────────

function QuotationTemplatePicker({ onPick }: { onPick: (t: Quotation["template"]) => void }) {
  const [open, setOpen] = useState(false);
  const templates: { id: Quotation["template"]; label: string }[] = [
    { id: "landscaping", label: "Landscaping Project" },
    { id: "maintenance", label: "Garden Maintenance (Recurring)" },
    { id: "rental", label: "Plant Rental" },
    { id: "consultancy", label: "Consultancy" },
  ];
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="w-full border-2 border-dashed border-[#2E7D32]/30 rounded-xl py-2.5 text-xs font-bold text-[#2E7D32]">
        + New Quotation
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] font-bold text-[#6B7280] mb-1">Choose a template</p>
      {templates.map((t) => (
        <button key={t.id} onClick={() => onPick(t.id)} className="bg-[#F7F8FA] rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#1A2332] hover:bg-[#E8F5E9] transition-colors">
          {t.label}
        </button>
      ))}
    </div>
  );
}

function SiteVisitModal({ onClose, onSave }: { onClose: () => void; onSave: (notes: string, date: string) => void }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  return (
    <ModalShell
      title="Log Site Visit"
      onClose={onClose}
      footer={<button onClick={() => onSave(notes, date)} disabled={!notes} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3 font-bold text-sm">Save Visit</button>}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Visit Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Notes / Findings</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Site conditions, client requests, measurements..." className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" />
        </div>
      </div>
    </ModalShell>
  );
}

function NewInquiryForm({ onBack, onCreate }: {
  onBack: () => void;
  onCreate: (data: Omit<Inquiry, "id" | "createdDate" | "status" | "siteVisits" | "quotationIds" | "convertedProjectId">) => void | Promise<void>;
}) {
  const [clientName, setClientName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactChannel, setContactChannel] = useState<Inquiry["contactChannel"]>("phone");
  const [requirementNotes, setRequirementNotes] = useState("");

  const canSubmit = clientName.trim() && contactPerson.trim() && phone.trim();

  return (
    <div className="flex flex-col h-full">
      <AppBackBar title="New Inquiry" onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <div className="flex flex-col gap-4">
          <Field label="Client / Company Name"><input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="e.g. Grameenphone Ltd" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" /></Field>
          <Field label="Contact Person"><input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="Name" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone"><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxx-xxxxxx" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" /></Field>
            <Field label="Email"><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@client.com" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" /></Field>
          </div>
          <Field label="How did they reach out?">
            <div className="flex gap-2">
              {(["phone", "email", "referral"] as const).map((c) => (
                <button key={c} onClick={() => setContactChannel(c)} className={`flex-1 rounded-xl py-2.5 text-xs font-bold capitalize ${contactChannel === c ? "bg-[#2E7D32] text-white" : "bg-[#F0F2F5] text-[#6B7280]"}`}>{c}</button>
              ))}
            </div>
          </Field>
          <Field label="Requirement Notes"><textarea value={requirementNotes} onChange={(e) => setRequirementNotes(e.target.value)} rows={4} placeholder="What does the client need? Include any details from the call or referral." className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" /></Field>
        </div>
      </div>
      <div className="px-5 py-4 border-t border-black/5 shrink-0">
        <button
          disabled={!canSubmit}
          onClick={() => onCreate({ clientName, contactPerson, phone, email, contactChannel, requirementNotes })}
          className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20"
        >
          Save Inquiry
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}

function QuotationBuilderScreen({
  quotationId, version, template,
  initialItems, initialNotes,
  initialRecipient, initialAddressLine1, initialAddressLine2,
  initialPoint1, initialPoint2, initialPoint3,
  initialAmountInWords, initialSignatureImageDataUrl,
  onBack, onSave,
}: {
  quotationId: string;
  version: number;
  template: Quotation["template"];
  initialItems: QuotationLineItem[];
  initialNotes: string;
  initialRecipient: string;
  initialAddressLine1: string;
  initialAddressLine2: string;
  initialPoint1: string;
  initialPoint2: string;
  initialPoint3: string;
  initialAmountInWords: string;
  initialSignatureImageDataUrl: string | undefined;
  onBack: () => void;
  onSave: (
    items: QuotationLineItem[],
    notes: string,
    extras?: Partial<Pick<QuotationVersion,
      | "recipient" | "addressLine1" | "addressLine2" | "subject"
      | "point1" | "point2" | "point3" | "amountInWords" | "signatureImageDataUrl"
    >>,
  ) => void;
}) {
  const [items, setItems] = useState<QuotationLineItem[]>(initialItems.length ? initialItems : []);
  const [notes, setNotes] = useState(initialNotes);
  const [recipient, setRecipient] = useState(initialRecipient);
  const [addressLine1, setAddressLine1] = useState(initialAddressLine1);
  const [addressLine2, setAddressLine2] = useState(initialAddressLine2);
  const [point1, setPoint1] = useState(initialPoint1);
  const [point2, setPoint2] = useState(initialPoint2);
  const [point3, setPoint3] = useState(initialPoint3);
  const [amountInWords, setAmountInWords] = useState(initialAmountInWords);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>(initialSignatureImageDataUrl);
  const [includeVAT, setIncludeVAT] = useState(false);
  const [vatPercent, setVatPercent] = useState(5);

  const isRental = template === "rental";

  const addItem = () => setItems((prev) => [...prev, { id: `L${Date.now()}`, description: "", quantity: 1, rate: 0 }]);
  const updateItem = (id: string, patch: Partial<QuotationLineItem>) => setItems((prev) => prev.map((it) => it.id === id ? { ...it, ...patch } : it));
  const removeItem = (id: string) => setItems((prev) => prev.filter((it) => it.id !== id));
  const subtotal = isRental
    ? items.reduce((sum, it) => sum + it.rate, 0)
    : items.reduce((sum, it) => sum + it.quantity * it.rate, 0);
  const vat = includeVAT ? Math.round(subtotal * (vatPercent / 100)) : 0;
  const total = subtotal + vat;

  function handleSignatureFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") setSignatureDataUrl(result);
    };
    reader.readAsDataURL(file);
  }

  function handleSave() {
    onSave(items, notes, {
      recipient,
      addressLine1,
      addressLine2,
      point1,
      point2,
      point3,
      amountInWords,
      signatureImageDataUrl: signatureDataUrl,
    });
  }

  return (
    <div className="flex flex-col h-full">
      <AppBackBar title={`${quotationId} · v${version}`} onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>

        {/* Recipient block — printed in the .docx as {{recipient}}, {{address line 1/2}} */}
        <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
          <p className="text-[11px] font-bold text-[#1A2332] uppercase tracking-wide mb-3">Recipient</p>
          <Field label="Recipient / Company">
            <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="e.g. Grameenphone Ltd" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </Field>
          <div className="grid grid-cols-1 gap-3 mt-3">
            <Field label="Address Line 1">
              <input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="Street / area" className="w-full bg-[#F0F2F5] rounding-x rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
            </Field>
            <Field label="Address Line 2">
              <input value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} placeholder="City / postcode" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
            </Field>
          </div>
          <p className="text-[10px] text-[#9CA3AF] mt-2">
            Subject (printed on document): <span className="font-bold text-[#374151]">
              {isRental ? "Quotation for Plants Rental Service" : "Quotation for Landscaping"}
            </span>
          </p>
        </div>

        {/* Line items — printed as {{item 1/2}}, {{qty_*}}, {{rate_*}}, {{amount_*}} */}
        <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
          <p className="text-[11px] font-bold text-[#1A2332] uppercase tracking-wide mb-3">Line Items</p>
          <div className="flex flex-col gap-3">
            {items.map((it, idx) => (
              <div key={it.id} className="bg-[#F7F8FA] rounded-xl p-3 border border-black/5">
                <div className="flex items-start gap-2 mb-2">
                  <span className="w-6 h-6 rounded-md bg-[#2E7D32] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    value={it.description} onChange={(e) => updateItem(it.id, { description: e.target.value })}
                    placeholder={idx === 0 ? "Item 1 description" : idx === 1 ? "Item 2 description" : "Item description"}
                    className="flex-1 bg-white rounded-lg px-3 py-2 text-xs outline-none placeholder:text-[#9CA3AF] border border-black/5"
                  />
                  <button onClick={() => removeItem(it.id)} className="w-8 h-8 rounded-lg bg-[#FDECEA] flex items-center justify-center text-[#D32F2F] shrink-0">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className={`grid gap-2 ${isRental ? "grid-cols-1" : "grid-cols-3"}`}>
                  {!isRental && (
                    <div>
                      <label className="text-[9px] text-[#9CA3AF] font-bold uppercase">Qty</label>
                      <input type="number" value={it.quantity} onChange={(e) => updateItem(it.id, { quantity: Number(e.target.value) })} className="w-full bg-white rounded-lg px-2 py-1.5 text-xs outline-none border border-black/5" />
                    </div>
                  )}
                  <div>
                    <label className="text-[9px] text-[#9CA3AF] font-bold uppercase">Rate (৳){isRental ? " / month" : ""}</label>
                    <input type="number" value={it.rate} onChange={(e) => updateItem(it.id, { rate: Number(e.target.value) })} className="w-full bg-white rounded-lg px-2 py-1.5 text-xs outline-none border border-black/5" />
                  </div>
                  {!isRental && (
                    <div>
                      <label className="text-[9px] text-[#9CA3AF] font-bold uppercase">Amount</label>
                      <div className="bg-[#E8F5E9] rounded-lg px-2 py-1.5 text-xs font-bold text-[#2E7D2F]">{fmtBDT(it.quantity * it.rate)}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <button onClick={addItem} className="border-2 border-dashed border-[#2E7D32]/30 rounded-xl py-2.5 text-xs font-bold text-[#2E7D32]">+ Add Line Item</button>
          </div>
        </div>

        {/* VAT — optional */}
        <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
          <label className="flex items-center gap-2 text-xs font-bold text-[#1A2332] mb-2">
            <input type="checkbox" checked={includeVAT} onChange={(e) => setIncludeVAT(e.target.checked)} className="accent-[#2E7D32]" />
            Include VAT
          </label>
          {includeVAT ? (
            <div className="flex items-center gap-2">
              <input type="number" value={vatPercent} onChange={(e) => setVatPercent(Number(e.target.value))} className="w-20 bg-white rounded-lg px-2 py-1.5 text-xs outline-none border border-black/5" />
              <span className="text-xs text-[#6B7280]">% — VAT: {fmtBDT(vat)} | Total: {fmtBDT(total)}</span>
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">Total: {fmtBDT(subtotal)} (no VAT)</p>
          )}
        </div>

        {/* Bullet points — printed as {{point 1/2/3}} (landscaping template only) */}
        {!isRental && (
          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <p className="text-[11px] font-bold text-[#1A2332] uppercase tracking-wide mb-3">Terms / Bullet Points</p>
            <div className="flex flex-col gap-2">
              <input value={point1} onChange={(e) => setPoint1(e.target.value)} placeholder="Payment terms (50% advance, etc.)" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-xs outline-none placeholder:text-[#9CA3AF]" />
              <input value={point2} onChange={(e) => setPoint2(e.target.value)} placeholder="Validity / warranty" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-xs outline-none placeholder:text-[#9CA3AF]" />
              <input value={point3} onChange={(e) => setPoint3(e.target.value)} placeholder="Scope of work note" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-xs outline-none placeholder:text-[#9CA3AF]" />
            </div>
          </div>
        )}

        {/* Amount in words — printed as {{amount in words}} */}
        {!isRental && (
          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <Field label="Amount in Words (override)">
              <textarea value={amountInWords} onChange={(e) => setAmountInWords(e.target.value)} rows={2} placeholder={`Auto: ${fmtBDT(total)} Taka Only`} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" />
            </Field>
          </div>
        )}

        {/* Signature image — printed as {{sign.jpg}} (optional) */}
        <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
          <Field label="Signature Image (optional)">
            <input type="file" accept="image/*" onChange={handleSignatureFile} className="w-full text-xs text-[#6B7280] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#2E7D32] file:text-white file:font-bold file:cursor-pointer" />
            {signatureDataUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img src={signatureDataUrl} alt="Signature preview" className="h-12 rounded border border-black/5 bg-white" />
                <button onClick={() => setSignatureDataUrl(undefined)} className="text-[11px] font-bold text-[#D32F2F]">Remove</button>
              </div>
            )}
          </Field>
        </div>

        <Field label="Terms & Notes">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Additional notes for the printed document..." className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" />
        </Field>

        <div className="bg-[#1A2332] rounded-2xl p-4 mt-4 flex items-center justify-between">
          <span className="text-xs font-bold text-white/70">{isRental ? "Monthly Rate" : "Total"}</span>
          <span className="text-lg font-bold text-white">{fmtBDT(total)}</span>
        </div>
      </div>
      <div className="px-5 py-4 border-t border-black/5 shrink-0">
        <button onClick={handleSave} disabled={items.length === 0} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20">
          Save & Preview
        </button>
      </div>
    </div>
  );
}

function QuotationPreviewScreen({
  inquiry, quotation, onBack, onEdit, onRevise, onHistory, onMarkOutcome,
}: {
  inquiry: Inquiry; quotation: Quotation; onBack: () => void; onEdit: () => void; onRevise: () => void;
  onHistory: () => void; onMarkOutcome: (outcome: "accepted" | "rejected") => void;
}) {
  const live = quotation.versions[quotation.versions.length - 1];
  const total = live.lineItems.reduce((sum, li) => sum + li.quantity * li.rate, 0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Map the quotation template id (`landscaping` / `rental`) to the matching
  // entry in `TEMPLATES`. A future "letterhead" preset could also be added.
  const tplEntry = quotation.template === "rental" ? TEMPLATES.rental : TEMPLATES.landscaping;

  async function handleExport() {
    setExportError(null);
    setExporting(true);
    const tpl = getTemplate(tplEntry.templateId);
    if (!tpl) {
      setExporting(false);
      setExportError(`No template registered for "${tplEntry.templateId}".`);
      return;
    }
    const data = tpl.buildData(quotation, { client: { name: inquiry.clientName } });
    const res = await exportDocument({
      templateId: tpl.templateId,
      data,
      filename: `${quotation.id} v${live.version}.docx`,
    });
    setExporting(false);
    if (!res.ok) setExportError(res.message);
  }

  return (
    <div className="flex flex-col h-full">
      <AppBackBar
        title="Quotation Preview"
        onBack={onBack}
        action={quotation.versions.length > 1 ? (
          <button onClick={onHistory} className="w-9 h-9 rounded-xl bg-[#F0F2F5] flex items-center justify-center"><History size={16} className="text-[#374151]" /></button>
        ) : undefined}
      />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        {/* Document-style preview */}
        <div className="bg-white rounded-2xl border border-black/5 p-5 mb-4 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-dashed border-black/10">
            <div>
              <p className="text-sm font-bold text-[#1A2332]">Green Garden Agricultural Co.</p>
              <p className="text-[10px] text-[#9CA3AF]">Quotation {quotation.id} · Version {live.version}</p>
            </div>
            <StatusPill label={live.status} tone={live.status === "accepted" ? "green" : live.status === "rejected" ? "red" : "grey"} />
          </div>
          <div className="mb-4">
            <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wide mb-1">To</p>
            <p className="text-sm font-bold text-[#1A2332]">{inquiry.clientName}</p>
            <p className="text-xs text-[#6B7280]">{inquiry.contactPerson} · {inquiry.phone}</p>
          </div>
          <div className="flex flex-col gap-2 mb-4">
            {live.lineItems.map((li) => (
              <div key={li.id} className="flex items-center justify-between text-xs">
                <div className="flex-1 pr-2">
                  <p className="text-[#1A2332] font-medium">{li.description || "(untitled item)"}</p>
                  <p className="text-[#9CA3AF]">{li.quantity} × {fmtBDT(li.rate)}</p>
                </div>
                <p className="font-bold text-[#1A2332]">{fmtBDT(li.quantity * li.rate)}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-black/10">
            <span className="text-xs font-bold text-[#1A2332]">Total</span>
            <span className="text-base font-bold text-[#2E7D32]">{fmtBDT(total)}</span>
          </div>
          {live.termsNotes && <p className="text-[11px] text-[#6B7280] mt-3 pt-3 border-t border-black/10">{live.termsNotes}</p>}
        </div>

        {exportError && (
          <p className="text-xs text-[#D32F2F] mb-2 px-1">{exportError}</p>
        )}
        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full bg-white border border-black/10 text-[#1A2332] rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-xs mb-3 disabled:opacity-60"
        >
          <Download size={14} /> {exporting ? "Generating…" : "Download as DOCX"}
        </button>

        {live.status === "draft" || live.status === "sent" ? (
          <div className="flex flex-col gap-2">
            <button onClick={onEdit} className="w-full bg-[#F0F2F5] text-[#1A2332] rounded-xl py-3 font-bold text-xs">Edit Line Items</button>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => onMarkOutcome("accepted")} className="bg-[#E8F5E9] text-[#2E7D32] rounded-xl py-3 font-bold text-xs flex items-center justify-center gap-1.5"><CheckCircle2 size={14} /> Client Accepted</button>
              <button onClick={() => onMarkOutcome("rejected")} className="bg-[#FDECEA] text-[#D32F2F] rounded-xl py-3 font-bold text-xs flex items-center justify-center gap-1.5"><XCircle size={14} /> Rejected</button>
            </div>
            <button onClick={onRevise} className="w-full text-[#2E7D32] text-xs font-bold py-2">+ Create Revised Version</button>
          </div>
        ) : live.status === "rejected" ? (
          <button onClick={onRevise} className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 font-bold text-sm">Client Requested Reconsideration — Revise</button>
        ) : (
          <div className="bg-[#E8F5E9] rounded-xl p-3 flex items-center gap-2">
            <CheckCircle2 size={16} className="text-[#2E7D32]" />
            <p className="text-xs font-bold text-[#2E7D32]">Accepted — ready to convert to Project</p>
          </div>
        )}
      </div>
    </div>
  );
}
