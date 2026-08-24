import { useState, useEffect } from "react";
import {
  Search, Receipt, FileCheck, Plus, Trash2, Download, CheckCircle2,
  ChevronRight, LogOut, Building2, Mail, Phone, MapPin,
} from "lucide-react";
import { AppBackBar, EmptyState, StatusPill, type AppTab } from "./components/AppChrome";
import type { Invoice, AdHocLineItem, Project, MushakChalan } from "./types";
import { useResource, mutateResource } from "./lib/useResource";
import { exportDocument } from "./lib/docExport";
import { TEMPLATES, numberToWordsEN } from "./lib/templates";
import {
  listInvoices, listProjects, listMushak,
  createInvoice, addPayment, createMushak, nextInvoiceId, nextMushakId,
} from "./lib/queries";
import { updateProject } from "./lib/queries/projects";

type Section = "invoices" | "mushak";
type Route = "list" | "invoice-create" | "invoice-detail" | "mushak-form" | "mushak-preview";

const fmtBDT = (n: number) => `৳${n.toLocaleString("en-BD")}`;

export interface InvoiceDraft { projectId: string; milestoneId?: string }

export function BillingModule({
  activeTab, setActiveTab, onProfileClick,
  draft, onDraftConsumed,
}: {
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
  draft: InvoiceDraft | null; onDraftConsumed: () => void;
}) {
  // Server-backed resources, shared with the rest of the app via the useResource cache.
  const invoicesR = useResource<Invoice[]>("invoices", listInvoices);
  const projectsR = useResource<Project[]>("projects", listProjects);
  const mushakR = useResource<MushakChalan[]>("mushak", listMushak);
  const invoices = invoicesR.data ?? [];
  const projects = projectsR.data ?? [];
  const mushakChalans = mushakR.data ?? [];

  const [section, setSection] = useState<Section>("invoices");
  const [route, setRoute] = useState<Route>("list");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [selectedMushakId, setSelectedMushakId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  useEffect(() => {
    if (draft) {
      setRoute("invoice-create");
      setSection("invoices");
    }
  }, [draft]);

  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId) || null;
  const selectedMushak = mushakChalans.find((m) => m.id === selectedMushakId) || null;

  async function handleCreateInvoice(inv: Omit<Invoice, "id" | "status" | "payments" | "issueDate">) {
    setSubmitError(null);
    // Prevent duplicate invoices per milestone / billing period
    if (inv.type === "milestone" && inv.milestoneId) {
      const dup = invoices.find((i) => i.projectId === inv.projectId && i.milestoneId === inv.milestoneId);
      if (dup) {
        setSubmitError(`An invoice for this milestone already exists (${dup.id}).`);
        return;
      }
    }
    if (inv.type === "recurring" && inv.billingPeriod) {
      const dup = invoices.find((i) => i.projectId === inv.projectId && i.type === "recurring" && i.billingPeriod === inv.billingPeriod);
      if (dup) {
        setSubmitError(`An invoice for ${inv.billingPeriod} already exists (${dup.id}).`);
        return;
      }
    }
    setSubmitting(true);
    const idRes = await nextInvoiceId();
    if (idRes.error || !idRes.data) {
      setSubmitting(false);
      setSubmitError(idRes.error?.message ?? "Could not generate invoice ID.");
      return;
    }
    const id = idRes.data;
    const issueDate = new Date().toISOString().slice(0, 10);
    const { data, error } = await createInvoice({
      id,
      projectId: inv.projectId,
      type: inv.type,
      milestoneId: inv.milestoneId,
      billingPeriod: inv.billingPeriod,
      baseAmount: inv.baseAmount,
      totalAmount: inv.totalAmount,
      adHocLineItems: inv.adHocLineItems?.map((a) => ({ description: a.description, amount: a.amount })) ?? [],
      issueDate,
      status: "unpaid",
    });
    setSubmitting(false);
    if (error || !data) {
      setSubmitError(error?.message ?? "Failed to create invoice.");
      return;
    }
    if (inv.type === "milestone" && inv.milestoneId) {
      const proj = projects.find((p) => p.id === inv.projectId);
      if (proj) {
        const updated = proj.milestones.map((m) => m.id === inv.milestoneId ? { ...m, status: "invoiced" as const } : m);
        const upRes = await updateProject(proj.id, { milestones: updated });
        if (upRes.error) console.error("[projects] milestone invoiced update failed:", upRes.error.message);
        else await projectsR.refresh();
      }
    }
    await invoicesR.refresh();
    onDraftConsumed();
    setSelectedInvoiceId(id);
    setRoute("invoice-detail");
  }

  async function handleRecordPayment(amount: number, date: string) {
    if (!selectedInvoiceId || !selectedInvoice) return;
    setSubmitError(null);
    setSubmitting(true);
    const prevPaid = selectedInvoice.payments.reduce((s, p) => s + p.amount, 0);
    const { error: payErr } = await addPayment(selectedInvoiceId, { amount, date });
    if (payErr) {
      setSubmitting(false);
      setSubmitError(payErr.message);
      return;
    }
    await invoicesR.refresh();
    const newPaid = prevPaid + amount;
    if (newPaid >= selectedInvoice.totalAmount - 0.01 && selectedInvoice.type === "milestone" && selectedInvoice.milestoneId) {
      const proj = projects.find((p) => p.id === selectedInvoice.projectId);
      if (proj) {
        const updated = proj.milestones.map((m) => m.id === selectedInvoice.milestoneId ? { ...m, status: "paid" as const } : m);
        const upRes = await updateProject(proj.id, { milestones: updated });
        if (upRes.error) console.error("[projects] milestone paid update failed:", upRes.error.message);
        else await projectsR.refresh();
      }
    }
    setSubmitting(false);
  }

  async function handleCreateMushak(data: Omit<MushakChalan, "id">) {
    setSubmitError(null);
    setSubmitting(true);
    const idRes = await nextMushakId();
    if (idRes.error || !idRes.data) {
      setSubmitting(false);
      setSubmitError(idRes.error?.message ?? "Could not generate Mushak ID.");
      return;
    }
    const id = idRes.data;
    const { data: created, error } = await createMushak({ ...data, id });
    setSubmitting(false);
    if (error || !created) {
      setSubmitError(error?.message ?? "Failed to create Mushak 6.3.");
      return;
    }
    await mushakR.refresh();
    setSelectedMushakId(created.id);
    setRoute("mushak-preview");
  }

  async function handleExportInvoice() {
    if (!selectedInvoice) return;
    setExportError(null);
    setExportingId(selectedInvoice.id);
    const project = projects.find((p) => p.id === selectedInvoice.projectId);
    const data = TEMPLATES.invoice.buildData(selectedInvoice, { project });
    const res = await exportDocument({
      templateId: TEMPLATES.invoice.templateId,
      data,
      filename: `${selectedInvoice.id}.docx`,
    });
    setExportingId(null);
    if (!res.ok) setExportError(res.message);
  }

  async function handleExportMushak() {
    if (!selectedMushak) return;
    setExportError(null);
    setExportingId(selectedMushak.id);
    const data = TEMPLATES.mushak.buildData(selectedMushak);
    const res = await exportDocument({
      templateId: TEMPLATES.mushak.templateId,
      data,
      filename: `${selectedMushak.id}.docx`,
    });
    setExportingId(null);
    if (!res.ok) setExportError(res.message);
  }

  // ── INVOICE CREATE ──────────────────────────────────────────────────────
  if (route === "invoice-create") {
    return (
      <InvoiceCreateScreen
        projects={projects}
        draft={draft}
        onBack={() => { onDraftConsumed(); setRoute("list"); }}
        onSubmit={handleCreateInvoice}
      />
    );
  }

  // ── INVOICE DETAIL ───────────────────────────────────────────────────────
  if (route === "invoice-detail" && selectedInvoice) {
    const project = projects.find((p) => p.id === selectedInvoice.projectId);
    const paidSoFar = selectedInvoice.payments.reduce((s, p) => s + p.amount, 0);
    const remaining = selectedInvoice.totalAmount - paidSoFar;
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selectedInvoice.id} onBack={() => setRoute("list")} />
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          {submitError && (
            <div className="mb-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2">
              {submitError}
            </div>
          )}
          <div className="bg-white rounded-2xl border border-black/5 p-5 mb-4 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-dashed border-black/10">
              <div>
                <p className="text-sm font-bold text-[#1A2332]">{project?.name || selectedInvoice.projectId}</p>
                <p className="text-[10px] text-[#9CA3AF]">{selectedInvoice.type === "milestone" ? "Milestone Invoice" : `Recurring · ${selectedInvoice.billingPeriod}`}</p>
              </div>
              <StatusPill label={selectedInvoice.status.replace("-", " ")} tone={selectedInvoice.status === "paid" ? "green" : selectedInvoice.status === "partially-paid" ? "amber" : "red"} />
            </div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#6B7280]">Base Amount</span>
              <span className="font-semibold text-[#1A2332]">{fmtBDT(selectedInvoice.baseAmount)}</span>
            </div>
            {selectedInvoice.adHocLineItems.map((li) => (
              <div key={li.id} className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#6B7280]">{li.description}</span>
                <span className="font-semibold text-[#1A2332]">{fmtBDT(li.amount)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3 mt-2 border-t border-black/10">
              <span className="text-xs font-bold text-[#1A2332]">Total</span>
              <span className="text-base font-bold text-[#2E7D32]">{fmtBDT(selectedInvoice.totalAmount)}</span>
            </div>
          </div>

          <button
            onClick={handleExportInvoice}
            disabled={exportingId === selectedInvoice.id}
            className="w-full bg-white border border-black/10 text-[#1A2332] rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-xs mb-4 disabled:opacity-60"
          >
            <Download size={14} /> {exportingId === selectedInvoice.id ? "Generating…" : "Download as DOCX"}
          </button>
          {exportError && (
            <p className="text-xs text-[#D32F2F] -mt-3 mb-3 px-1">{exportError}</p>
          )}

          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-[#1A2332]">Payments</p>
              <span className="text-[11px] text-[#9CA3AF]">{fmtBDT(remaining)} remaining</span>
            </div>
            {selectedInvoice.payments.length === 0 ? (
              <p className="text-xs text-[#9CA3AF] mb-3">No payments recorded yet.</p>
            ) : (
              <div className="flex flex-col gap-2 mb-3">
                {selectedInvoice.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between bg-[#F7F8FA] rounded-xl p-2.5 text-xs">
                    <span className="text-[#6B7280]">{p.date}</span>
                    <span className="font-bold text-[#2E7D32]">{fmtBDT(p.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            {remaining > 0 && <PaymentInlineForm max={remaining} onRecord={handleRecordPayment} />}
          </div>
        </div>
      </div>
    );
  }

  // ── MUSHAK FORM ──────────────────────────────────────────────────────────
  if (route === "mushak-form") {
    return <MushakFormScreen onBack={() => setRoute("list")} onSubmit={handleCreateMushak} />;
  }

  // ── MUSHAK PREVIEW ───────────────────────────────────────────────────────
  if (route === "mushak-preview" && selectedMushak) {
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selectedMushak.id} onBack={() => setRoute("list")} />
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          <div className="bg-white rounded-2xl border border-black/5 p-5 mb-4 shadow-sm">
            <div className="text-center mb-4 pb-4 border-b border-dashed border-black/10">
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wide">National Board of Revenue</p>
              <p className="text-sm font-bold text-[#1A2332]">Mushak 6.3 — VAT Chalan</p>
            </div>
            <div className="flex flex-col gap-2 text-xs">
              <Row label="Date" value={selectedMushak.date} />
              <Row label="Client" value={selectedMushak.clientName} />
              <Row label="Description" value={selectedMushak.description} />
              <Row label="Amount" value={fmtBDT(selectedMushak.amount)} />
              <Row label="VAT (15%)" value={fmtBDT(selectedMushak.vatAmount)} />
            </div>
          </div>
          <button
            onClick={handleExportMushak}
            disabled={exportingId === selectedMushak.id}
            className="w-full bg-white border border-black/10 text-[#1A2332] rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-xs disabled:opacity-60"
          >
            <Download size={14} /> {exportingId === selectedMushak.id ? "Generating…" : "Download as DOCX"}
          </button>
          {exportError && (
            <p className="text-xs text-[#D32F2F] mt-2 px-1">{exportError}</p>
          )}
        </div>
      </div>
    );
  }

  // ── SECTION LIST ─────────────────────────────────────────────────────────
  const filteredInvoices = invoices.filter((i) => {
    const proj = projects.find((p) => p.id === i.projectId);
    return proj?.name.toLowerCase().includes(search.toLowerCase()) || i.id.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-black/5 px-5 pt-12 pb-4 md:pt-6 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em]">Green Garden</p>
            <h1 className="text-[#1A2332] text-xl font-bold">Billing</h1>
          </div>
          <button onClick={onProfileClick} className="w-9 h-9 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] font-bold text-xs md:hidden">MR</button>
        </div>
        <div className="flex gap-2 mb-3">
          {([["invoices", "Invoices", Receipt], ["mushak", "Mushak 6.3", FileCheck]] as [Section, string, any][]).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setSection(id)} className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${section === id ? "bg-[#2E7D32] text-white" : "bg-[#F0F2F5] text-[#6B7280]"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
        {section === "invoices" && (
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoices" className="w-full bg-[#F0F2F5] rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        {section === "invoices" ? (
          filteredInvoices.length === 0 ? (
            <EmptyState icon={<Receipt size={22} />} title="No invoices yet" message="Generate a milestone or recurring invoice from a project's Milestones/Billing tab." />
          ) : (
            <div className="flex flex-col gap-3">
              {filteredInvoices.map((inv) => {
                const project = projects.find((p) => p.id === inv.projectId);
                return (
                  <button key={inv.id} onClick={() => { setSelectedInvoiceId(inv.id); setRoute("invoice-detail"); }} className="bg-white rounded-2xl p-4 border border-black/5 text-left flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#FFF8E1] flex items-center justify-center text-[#B26A00] shrink-0"><Receipt size={18} /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#1A2332] truncate">{project?.name || inv.projectId}</p>
                      <p className="text-xs text-[#9CA3AF]">{inv.type === "milestone" ? "Milestone" : inv.billingPeriod} · {fmtBDT(inv.totalAmount)}</p>
                    </div>
                    <StatusPill label={inv.status.replace("-", " ")} tone={inv.status === "paid" ? "green" : inv.status === "partially-paid" ? "amber" : "red"} />
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="flex flex-col gap-3">
            <button onClick={() => setRoute("mushak-form")} className="w-full border-2 border-dashed border-[#2E7D32]/30 rounded-xl py-3 text-xs font-bold text-[#2E7D32] flex items-center justify-center gap-1.5 mb-1">
              <Plus size={14} /> New Mushak 6.3 Chalan
            </button>
            {mushakChalans.length === 0 ? (
              <EmptyState icon={<FileCheck size={22} />} title="No chalans generated yet" message="Fill in transaction details to generate a Mushak 6.3 form." />
            ) : mushakChalans.map((m) => (
              <button key={m.id} onClick={() => { setSelectedMushakId(m.id); setRoute("mushak-preview"); }} className="bg-white rounded-2xl p-4 border border-black/5 text-left flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#E3F2FD] flex items-center justify-center text-[#1565C0] shrink-0"><FileCheck size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A2332] truncate">{m.clientName}</p>
                  <p className="text-xs text-[#9CA3AF]">{m.date} · {fmtBDT(m.amount)}</p>
                </div>
                <ChevronRight size={16} className="text-[#9CA3AF]" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[#9CA3AF]">{label}</span>
      <span className="font-semibold text-[#1A2332]">{value}</span>
    </div>
  );
}

function PaymentInlineForm({ max, onRecord }: { max: number; onRecord: (amount: number, date: string) => void }) {
  const [amount, setAmount] = useState(String(max));
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  useEffect(() => { setAmount(String(max)); }, [max]);
  const num = Number(amount);
  const over = Number.isFinite(num) && num > max + 0.01;
  const invalid = !amount || !Number.isFinite(num) || num <= 0 || over;
  return (
    <div className="flex flex-col gap-2 pt-3 border-t border-black/5">
      <div className="flex gap-2">
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} max={max} className="flex-1 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-36 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
      </div>
      {over && <p className="text-[11px] text-[#D32F2F]">Amount exceeds remaining balance of {fmtBDT(max)}.</p>}
      <button onClick={() => onRecord(num, date)} disabled={invalid} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-2.5 font-bold text-xs">Record Payment</button>
    </div>
  );
}

function InvoiceCreateScreen({ projects, draft, onBack, onSubmit }: {
  projects: Project[]; draft: InvoiceDraft | null;
  onBack: () => void; onSubmit: (inv: Omit<Invoice, "id" | "status" | "payments" | "issueDate">) => void;
}) {
  const [projectId, setProjectId] = useState(draft?.projectId || projects[0]?.id || "");
  const project = projects.find((p) => p.id === projectId);
  const [milestoneId, setMilestoneId] = useState(draft?.milestoneId || project?.milestones[0]?.id || "");
  const [billingPeriod, setBillingPeriod] = useState(new Date().toLocaleString("en-US", { month: "long", year: "numeric" }));
  const [adHoc, setAdHoc] = useState<AdHocLineItem[]>([]);

  const milestone = project?.milestones.find((m) => m.id === milestoneId);
  const baseAmount = project?.billingType === "one-time"
    ? (project.contractValue * (milestone?.percentage || 0)) / 100
    : project?.monthlyRate || 0;
  const total = baseAmount + adHoc.reduce((s, a) => s + a.amount, 0);

  const addAdHoc = () => setAdHoc((prev) => [...prev, { id: `A${Date.now()}`, description: "", amount: 0 }]);
  const updateAdHoc = (id: string, patch: Partial<AdHocLineItem>) => setAdHoc((prev) => prev.map((a) => a.id === id ? { ...a, ...patch } : a));
  const removeAdHoc = (id: string) => setAdHoc((prev) => prev.filter((a) => a.id !== id));

  return (
    <div className="flex flex-col h-full">
      <AppBackBar title="New Invoice" onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Project</label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none mb-4">
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>

        {project?.billingType === "one-time" ? (
          <>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Milestone</label>
            <select value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none mb-4">
              {project.milestones.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.percentage}%)</option>)}
            </select>
          </>
        ) : (
          <>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Billing Period</label>
            <input value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none mb-4" />
          </>
        )}

        <div className="bg-[#F7F8FA] rounded-xl p-3 flex items-center justify-between mb-4">
          <span className="text-xs font-semibold text-[#6B7280]">Base Amount</span>
          <span className="text-sm font-bold text-[#1A2332]">{fmtBDT(baseAmount)}</span>
        </div>

        <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Ad Hoc Charges (extra / damage cost)</label>
        <div className="flex flex-col gap-2 mb-2">
          {adHoc.map((a) => (
            <div key={a.id} className="flex gap-2">
              <input value={a.description} onChange={(e) => updateAdHoc(a.id, { description: e.target.value })} placeholder="Description" className="flex-1 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
              <input type="number" value={a.amount} onChange={(e) => updateAdHoc(a.id, { amount: Number(e.target.value) })} placeholder="Amount" className="w-28 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
              <button onClick={() => removeAdHoc(a.id)} className="w-10 h-10 rounded-xl bg-[#FDECEA] flex items-center justify-center text-[#D32F2F] shrink-0"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
        <button onClick={addAdHoc} className="text-[11px] font-bold text-[#2E7D32] mb-4">+ Add Charge</button>

        <div className="bg-[#1A2332] rounded-2xl p-4 flex items-center justify-between">
          <span className="text-xs font-bold text-white/70">Total</span>
          <span className="text-lg font-bold text-white">{fmtBDT(total)}</span>
        </div>
      </div>
      <div className="px-5 py-4 border-t border-black/5 shrink-0">
        <button
          onClick={() => onSubmit({
            projectId, type: project?.billingType === "one-time" ? "milestone" : "recurring",
            milestoneId: project?.billingType === "one-time" ? milestoneId : undefined,
            billingPeriod: project?.billingType === "recurring" ? billingPeriod : undefined,
            baseAmount, adHocLineItems: adHoc, totalAmount: total,
          })}
          className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20"
        >
          Generate Invoice
        </button>
      </div>
    </div>
  );
}

function MushakFormScreen({ onBack, onSubmit }: { onBack: () => void; onSubmit: (data: Omit<MushakChalan, "id">) => void }) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayIso);
  const [clientName, setClientName] = useState("");
  const [clientTin, setClientTin] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [depositDate, setDepositDate] = useState(todayIso);
  // User-controlled override. Empty string means "use the auto-computed words".
  const [amountInWords, setAmountInWords] = useState("");
  const [overrideWords, setOverrideWords] = useState(false);

  const numAmount = Number(amount) || 0;
  const vat = Math.round(numAmount * 0.15);
  const total = numAmount + vat;
  const autoWords = total > 0 ? `${numberToWordsEN(total)} Taka Only` : "";
  const finalWords = overrideWords && amountInWords.trim()
    ? amountInWords.trim()
    : autoWords;

  const canSubmit = clientName.trim() && description.trim() && numAmount > 0;

  return (
    <div className="flex flex-col h-full">
      <AppBackBar title="New Mushak 6.3" onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Client Name</label>
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="e.g. Sumitomo Corporation" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Client BIN / TIN <span className="text-[#9CA3AF] font-normal">(optional)</span></label>
            <input value={clientTin} onChange={(e) => setClientTin(e.target.value)} placeholder="e.g. 0012345678901" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Advance payment - landscaping services" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Amount (৳)</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
          <div className="bg-[#F7F8FA] rounded-xl p-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B7280]">VAT (15%)</span>
            <span className="text-sm font-bold text-[#1A2332]">{fmtBDT(vat)}</span>
          </div>
          <div className="bg-[#F7F8FA] rounded-xl p-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6B7280]">Total</span>
            <span className="text-sm font-bold text-[#1A2332]">{fmtBDT(total)}</span>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">In Words</label>
            <div className="text-[11px] text-[#2E7D32] mb-1.5">
              Auto: <span className="font-semibold">{autoWords || "—"}</span>
            </div>
            <label className="flex items-center gap-2 text-[11px] text-[#6B7280] mb-1.5">
              <input
                type="checkbox"
                checked={overrideWords}
                onChange={(e) => setOverrideWords(e.target.checked)}
                className="accent-[#2E7D32]"
              />
              Override auto-computed words
            </label>
            <input
              value={amountInWords}
              onChange={(e) => setAmountInWords(e.target.value)}
              disabled={!overrideWords}
              placeholder={autoWords || "e.g. Ten Thousand Taka Only"}
              className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF] disabled:opacity-60"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Bank & Branch <span className="text-[#9CA3AF] font-normal">(optional)</span></label>
            <input value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} placeholder="e.g. DBBL, Dhanmondi Branch" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Deposit Date <span className="text-[#9CA3AF] font-normal">(optional)</span></label>
            <input type="date" value={depositDate} onChange={(e) => setDepositDate(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
          </div>
        </div>
      </div>
      <div className="px-5 py-4 border-t border-black/5 shrink-0">
        <button
          disabled={!canSubmit}
          onClick={() => onSubmit({
            date,
            clientName,
            clientTin: clientTin.trim(),
            description,
            amount: numAmount,
            vatAmount: vat,
            amountInWords: finalWords,
            bankBranch: bankBranch.trim(),
            depositDate: depositDate || undefined,
          })}
          className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20"
        >
          Generate Chalan
        </button>
      </div>
    </div>
  );
}

export function ProfileScreen({ onBack, onLogout }: { onBack: () => void; onLogout: () => void }) {
  const profile = {
    name: "Mohammad Raisul Islam", designation: "Proprietor & CEO", email: "raisul.islam@greengardenbd.com",
    phone: "01711-000000", address: "House 14, Road 7, Dhanmondi, Dhaka-1205",
  };
  return (
    <div className="flex flex-col h-full">
      <AppBackBar title="Profile" onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <div className="bg-white rounded-2xl p-5 border border-black/5 mb-4 text-center">
          <div className="w-16 h-16 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] font-bold text-xl mx-auto mb-3">MR</div>
          <p className="text-sm font-bold text-[#1A2332]">{profile.name}</p>
          <p className="text-xs text-[#9CA3AF]">{profile.designation}</p>
        </div>
        <div className="bg-white rounded-2xl border border-black/5 divide-y divide-black/5 mb-4">
          <div className="flex items-center gap-3 p-4"><Building2 size={16} className="text-[#9CA3AF]" /><span className="text-xs text-[#374151]">Green Garden Agricultural Co.</span></div>
          <div className="flex items-center gap-3 p-4"><Mail size={16} className="text-[#9CA3AF]" /><span className="text-xs text-[#374151]">{profile.email}</span></div>
          <div className="flex items-center gap-3 p-4"><Phone size={16} className="text-[#9CA3AF]" /><span className="text-xs text-[#374151]">{profile.phone}</span></div>
          <div className="flex items-center gap-3 p-4"><MapPin size={16} className="text-[#9CA3AF]" /><span className="text-xs text-[#374151]">{profile.address}</span></div>
        </div>
        <button onClick={onLogout} className="w-full bg-white border border-black/10 text-[#D32F2F] rounded-xl py-3 flex items-center justify-center gap-2 font-bold text-xs">
          <LogOut size={14} /> Log Out
        </button>
      </div>
    </div>
  );
}
