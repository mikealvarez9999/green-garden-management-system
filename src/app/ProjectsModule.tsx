import { useState, useEffect } from "react";
import {
  Search, ChevronRight, MapPin, User, Calendar, FileText, Flag,
  ShoppingCart, Users, Receipt, CheckCircle2, Clock, FileCheck, Paperclip,
} from "lucide-react";
import { AppBackBar, EmptyState, StatusPill, ModalShell, type AppTab } from "./components/AppChrome";
import { useResource, mutateResource } from "./lib/useResource";
import {
  listProjects, listProcurementRequests, listLabour, listInvoices,
  updateProject, upsertClientPO,
} from "./lib/queries";
import type { Project, ProjectStatus, Milestone } from "./types";

type Route = "list" | "detail";
type DetailTab = "overview" | "milestones" | "procurement" | "labour" | "invoices";

const fmtBDT = (n: number) => `৳${n.toLocaleString("en-BD")}`;

function statusTone(status: ProjectStatus) {
  if (status === "completed") return "green";
  if (status === "in-progress") return "blue";
  return "amber";
}
function statusLabel(status: ProjectStatus) {
  return status === "in-progress" ? "In Progress" : status === "completed" ? "Completed" : "Planning";
}

export function ProjectsModule({
  activeTab, setActiveTab, onProfileClick,
  focusProjectId, onFocusConsumed, onGenerateInvoice,
}: {
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
  focusProjectId?: string | null;
  onFocusConsumed: () => void;
  onGenerateInvoice: (projectId: string, milestoneId?: string) => void;
}) {
  // Server-backed resources, shared with the rest of the app.
  const projectsR = useResource("projects", listProjects);
  const procurementR = useResource("procurement", listProcurementRequests);
  const labourR = useResource("labour", listLabour);
  const invoicesR = useResource("invoices", listInvoices);

  const projects = projectsR.data;
  const procurementRequests = procurementR.data;
  const labourAssignments = labourR.data;
  const invoices = invoicesR.data;

  const [route, setRoute] = useState<Route>(focusProjectId ? "detail" : "list");
  const [selectedId, setSelectedId] = useState<string | null>(focusProjectId ?? null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [search, setSearch] = useState("");
  const [showCPOModal, setShowCPOModal] = useState(false);
  const [showMilestoneEdit, setShowMilestoneEdit] = useState(false);

  // Consume the incoming focus request once, so a later plain tab-click
  // (bottom nav) doesn't re-trigger the same jump-to-detail behaviour.
  useEffect(() => {
    if (focusProjectId) onFocusConsumed();
  }, [focusProjectId]);

  const selected = projects.find((p) => p.id === selectedId) || null;

  function goDetail(id: string) {
    setSelectedId(id);
    setDetailTab("overview");
    setRoute("detail");
  }

  async function updateStatus(status: ProjectStatus) {
    if (!selectedId) return;
    const prev = projects.find((p) => p.id === selectedId)?.status;
    mutateResource("projects", (ps: Project[]) => ps.map((p) =>
      p.id === selectedId ? { ...p, status } : p,
    ));
    const res = await updateProject(selectedId, { status });
    if (res.error) {
      if (prev) mutateResource("projects", (ps: Project[]) => ps.map((p) => p.id === selectedId ? { ...p, status: prev } : p));
      console.error("[projects] updateStatus failed:", res.error.message);
    } else {
      await projectsR.refresh();
    }
  }

  async function updateSupervisor(supervisor: string) {
    if (!selectedId) return;
    const prev = projects.find((p) => p.id === selectedId)?.supervisor;
    mutateResource("projects", (ps: Project[]) => ps.map((p) =>
      p.id === selectedId ? { ...p, supervisor } : p,
    ));
    const res = await updateProject(selectedId, { supervisor });
    if (res.error) {
      if (prev !== undefined) mutateResource("projects", (ps: Project[]) => ps.map((p) => p.id === selectedId ? { ...p, supervisor: prev } : p));
      console.error("[projects] updateSupervisor failed:", res.error.message);
    } else {
      await projectsR.refresh();
    }
  }

  async function handleSaveCPO(poNumber: string, date: string, fileAttached: boolean) {
    if (!selectedId) return;
    const res = await upsertClientPO(selectedId, { poNumber, date, fileAttached });
    if (res.error) {
      console.error("[projects] upsertClientPO failed:", res.error.message);
      return;
    }
    await projectsR.refresh();
    setShowCPOModal(false);
  }

  async function handleSaveMilestones(newMilestones: Milestone[]) {
    if (!selectedId) return;
    const sum = newMilestones.reduce((s, m) => s + m.percentage, 0);
    if (Math.abs(sum - 100) > 0.01) {
      console.error("[projects] milestones must sum to 100%");
      return;
    }
    for (const m of newMilestones) {
      if (!m.label.trim() || m.percentage <= 0 || m.percentage > 100) {
        console.error("[projects] invalid milestone", m);
        return;
      }
    }
    const res = await updateProject(selectedId, { milestones: newMilestones });
    if (res.error) {
      console.error("[projects] update milestones failed:", res.error.message);
      return;
    }
    await projectsR.refresh();
    setShowMilestoneEdit(false);
  }

  // ── LIST ──────────────────────────────────────────────────────────────────
  if (route === "list") {
    const filtered = projects.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.client.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="flex flex-col h-full">
        <div className="bg-white border-b border-black/5 px-5 pt-12 pb-4 md:pt-6 shrink-0">
          <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em] mb-1">Green Garden</p>
          <h1 className="text-[#1A2332] text-xl font-bold mb-4">Projects</h1>
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search projects or clients" className="w-full bg-[#F0F2F5] rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          {filtered.length === 0 ? (
            <EmptyState icon={<FileText size={24} />} title="No projects yet" message="Projects are created automatically once a client accepts a quotation from the Inquiries tab." />
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((p) => (
                <button key={p.id} onClick={() => goDetail(p.id)} className="bg-white rounded-2xl p-4 border border-black/5 text-left hover:border-[#2E7D32]/30 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-[#1A2332] flex-1 pr-2">{p.name}</p>
                    <StatusPill label={statusLabel(p.status)} tone={statusTone(p.status)} />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#6B7280] mb-1"><MapPin size={12} /> {p.location}</div>
                  <div className="flex items-center gap-1.5 text-xs text-[#6B7280] mb-3">
                    <span className="capitalize bg-[#F0F2F5] px-2 py-0.5 rounded-full text-[10px] font-bold">{p.billingType === "one-time" ? "One-Time" : "Recurring"}</span>
                  </div>
                  {p.billingType === "one-time" ? (
                    <div className="h-1.5 bg-[#F0F2F5] rounded-full overflow-hidden">
                      <div className="h-full bg-[#2E7D32] rounded-full" style={{ width: `${p.progress}%` }} />
                    </div>
                  ) : (
                    <p className="text-xs text-[#9CA3AF]">{fmtBDT(p.monthlyRate || 0)} / month</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── DETAIL ───────────────────────────────────────────────────────────────
  if (route === "detail" && selected) {
    const projectProcurement = procurementRequests.filter((r) => r.projectId === selected.id);
    const projectLabour = labourAssignments.filter((l) => l.projectId === selected.id);
    const projectInvoices = invoices.filter((i) => i.projectId === selected.id);

    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selected.name} onBack={() => setRoute("list")} />
        <div className="bg-white border-b border-black/5 px-5 flex gap-1 overflow-x-auto shrink-0" style={{ scrollbarWidth: "none" }}>
          {([
            ["overview", "Overview"], ["milestones", selected.billingType === "one-time" ? "Milestones" : "Billing"],
            ["procurement", "Procurement"], ["labour", "Labour"], ["invoices", "Invoices"],
          ] as [DetailTab, string][]).map(([id, label]) => (
            <button key={id} onClick={() => setDetailTab(id)} className={`px-3.5 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${detailTab === id ? "border-[#2E7D32] text-[#2E7D32]" : "border-transparent text-[#9CA3AF]"}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          {detailTab === "overview" && (
            <div className="flex flex-col gap-4">
              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <div className="flex items-center justify-between mb-3">
                  <StatusPill label={statusLabel(selected.status)} tone={statusTone(selected.status)} />
                  <span className="text-[10px] text-[#9CA3AF]">{selected.id}</span>
                </div>
                <div className="flex flex-col gap-2 text-xs text-[#374151]">
                  <div className="flex items-center gap-2"><User size={14} className="text-[#9CA3AF]" /> {selected.client}</div>
                  <div className="flex items-center gap-2"><MapPin size={14} className="text-[#9CA3AF]" /> {selected.location}</div>
                  <div className="flex items-center gap-2"><Calendar size={14} className="text-[#9CA3AF]" /> Started {selected.startDate}</div>
                  <div className="flex items-center gap-2"><FileText size={14} className="text-[#9CA3AF]" /> From {selected.sourceInquiryId} · {selected.sourceQuotationId}</div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <p className="text-xs font-bold text-[#1A2332] mb-2">Supervisor</p>
                {(() => {
                  const OPTIONS = ["Abdul Karim", "Rafiqul Islam", "Jashim Uddin"];
                  const isCustom = selected.supervisor !== "" && !OPTIONS.includes(selected.supervisor) && selected.supervisor !== "Other";
                  const selectValue = isCustom || selected.supervisor === "Other" ? "Other" : selected.supervisor;
                  return (
                    <>
                      <select
                        value={selectValue}
                        onChange={(e) => {
                          if (e.target.value === "Other") {
                            if (!isCustom) updateSupervisor("");
                          } else {
                            updateSupervisor(e.target.value);
                          }
                        }}
                        className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none"
                      >
                        {OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        <option value="Other">Other (enter name)</option>
                      </select>
                      {(isCustom || selectValue === "Other") && (
                        <input
                          value={isCustom ? selected.supervisor : ""}
                          onChange={(e) => updateSupervisor(e.target.value)}
                          placeholder="Enter supervisor name"
                          className="w-full mt-2 bg-white border border-black/10 rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]"
                        />
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <p className="text-xs font-bold text-[#1A2332] mb-2">Project Status</p>
                <div className="grid grid-cols-3 gap-2">
                  {(["planning", "in-progress", "completed"] as ProjectStatus[]).map((s) => (
                    <button key={s} onClick={() => updateStatus(s)} className={`rounded-xl py-2.5 text-[11px] font-bold ${selected.status === s ? "bg-[#2E7D32] text-white" : "bg-[#F0F2F5] text-[#6B7280]"}`}>
                      {statusLabel(s)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-[#1A2332]">Client Purchase Order</p>
                  <button onClick={() => setShowCPOModal(true)} className="text-[11px] font-bold text-[#2E7D32]">{selected.clientPO ? "Edit" : "Record PO"}</button>
                </div>
                {selected.clientPO ? (
                  <div className="flex items-center justify-between bg-[#F7F8FA] rounded-xl p-3">
                    <div>
                      <p className="text-xs font-bold text-[#1A2332]">{selected.clientPO.poNumber}</p>
                      <p className="text-[10px] text-[#9CA3AF]">Received {selected.clientPO.date}</p>
                    </div>
                    {selected.clientPO.fileAttached && <Paperclip size={14} className="text-[#9CA3AF]" />}
                  </div>
                ) : (
                  <p className="text-xs text-[#9CA3AF]">No PO recorded yet.</p>
                )}
              </div>
              {showCPOModal && selected && (
                <CPOModal
                  initial={selected.clientPO}
                  onClose={() => setShowCPOModal(false)}
                  onSave={handleSaveCPO}
                />
              )}
            </div>
          )}

          {detailTab === "milestones" && selected.billingType === "one-time" && (
            <div className="flex flex-col gap-3">
              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-[#1A2332]">Contract Value</p>
                  <button onClick={() => setShowMilestoneEdit(true)} className="text-[11px] font-bold text-[#2E7D32]">Edit Milestones</button>
                </div>
                <p className="text-xl font-bold text-[#2E7D32]">{fmtBDT(selected.contractValue)}</p>
                <p className="text-[10px] text-[#9CA3AF] mt-1">Milestones must sum to 100%</p>
              </div>
              {selected.milestones.map((m) => (
                <div key={m.id} className="bg-white rounded-2xl p-4 border border-black/5">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-bold text-[#1A2332]">{m.label}</p>
                    <StatusPill label={m.status} tone={m.status === "paid" ? "green" : m.status === "invoiced" ? "blue" : "grey"} />
                  </div>
                  <p className="text-xs text-[#6B7280] mb-2">{m.percentage}% · {fmtBDT(selected.contractValue * m.percentage / 100)}</p>
                  {m.status === "pending" && (
                    <button onClick={() => onGenerateInvoice(selected.id, m.id)} className="text-[11px] font-bold text-[#2E7D32]">Generate Invoice →</button>
                  )}
                </div>
              ))}
              {showMilestoneEdit && (
                <MilestoneEditModal
                  milestones={selected.milestones}
                  onClose={() => setShowMilestoneEdit(false)}
                  onSave={handleSaveMilestones}
                />
              )}
            </div>
          )}

          {detailTab === "milestones" && selected.billingType === "recurring" && (
            <div className="flex flex-col gap-3">
              <div className="bg-white rounded-2xl p-4 border border-black/5">
                <p className="text-xs font-bold text-[#1A2332] mb-2">Monthly Contracted Rate</p>
                <p className="text-xl font-bold text-[#2E7D32]">{fmtBDT(selected.monthlyRate || 0)}<span className="text-xs text-[#9CA3AF] font-normal"> / month</span></p>
              </div>
              <button onClick={() => onGenerateInvoice(selected.id)} className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20">
                Generate This Month's Invoice
              </button>
            </div>
          )}

          {detailTab === "procurement" && (
            <div className="flex flex-col gap-3">
              {projectProcurement.length === 0 ? (
                <EmptyState icon={<ShoppingCart size={22} />} title="No procurement yet" message="Requests raised for this project will appear here." />
              ) : projectProcurement.map((r) => (
                <div key={r.id} className="bg-white rounded-2xl p-4 border border-black/5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold text-[#1A2332]">{r.id}</p>
                    <StatusPill label={r.status} tone={r.status === "fulfilled" ? "green" : r.status === "ordered" ? "blue" : "amber"} />
                  </div>
                  {r.materials.map((m, i) => (
                    <p key={i} className="text-xs text-[#6B7280]">{m.name} — {m.quantity}</p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {detailTab === "labour" && (
            <div className="flex flex-col gap-3">
              {projectLabour.length === 0 ? (
                <EmptyState icon={<Users size={22} />} title="No labour assigned" message="Worker assignments for this project will appear here." />
              ) : projectLabour.map((l) => (
                <div key={l.id} className="bg-white rounded-2xl p-4 border border-black/5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#1A2332]">{l.workerType}</p>
                    <p className="text-xs text-[#9CA3AF]">Since {l.date}</p>
                  </div>
                  <p className="text-lg font-bold text-[#2E7D32]">{l.count}</p>
                </div>
              ))}
            </div>
          )}

          {detailTab === "invoices" && (
            <div className="flex flex-col gap-3">
              {projectInvoices.length === 0 ? (
                <EmptyState icon={<Receipt size={22} />} title="No invoices yet" message="Invoices generated for this project will appear here." />
              ) : projectInvoices.map((inv) => (
                <div key={inv.id} className="bg-white rounded-2xl p-4 border border-black/5">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-bold text-[#1A2332]">{inv.id}</p>
                    <StatusPill label={inv.status.replace("-", " ")} tone={inv.status === "paid" ? "green" : inv.status === "partially-paid" ? "amber" : "red"} />
                  </div>
                  <p className="text-xs text-[#6B7280]">{inv.type === "milestone" ? "Milestone Invoice" : inv.billingPeriod}</p>
                  <p className="text-sm font-bold text-[#1A2332] mt-1">{fmtBDT(inv.totalAmount)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}

function CPOModal({ initial, onClose, onSave }: { initial?: { poNumber: string; date: string; fileAttached: boolean }; onClose: () => void; onSave: (poNumber: string, date: string, fileAttached: boolean) => void }) {
  const [poNumber, setPoNumber] = useState(initial?.poNumber ?? "");
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10));
  const [fileAttached, setFileAttached] = useState(initial?.fileAttached ?? false);
  const canSave = poNumber.trim() && date;
  return (
    <ModalShell
      title={initial ? "Edit Client PO" : "Record Client PO"}
      onClose={onClose}
      footer={<button onClick={() => onSave(poNumber.trim(), date, fileAttached)} disabled={!canSave} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3 font-bold text-sm">Save PO</button>}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">PO Number</label>
          <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="e.g. PO-2026-001" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">PO Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none" />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#374151]">
          <input type="checkbox" checked={fileAttached} onChange={(e) => setFileAttached(e.target.checked)} className="accent-[#2E7D32]" />
          File attached (scanned copy uploaded)
        </label>
      </div>
    </ModalShell>
  );
}

function MilestoneEditModal({ milestones, onClose, onSave }: { milestones: Milestone[]; onClose: () => void; onSave: (m: Milestone[]) => void }) {
  const [rows, setRows] = useState<Milestone[]>(() => milestones.map((m) => ({ ...m })));
  const sum = rows.reduce((s, r) => s + (Number(r.percentage) || 0), 0);
  const sumInvalid = Math.abs(sum - 100) > 0.01;
  const canSave = rows.length > 0 && !sumInvalid && rows.every((r) => r.label.trim() && r.percentage > 0 && r.percentage <= 100);

  const updateRow = (id: string, patch: Partial<Milestone>) => setRows((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r));
  const addRow = () => setRows((prev) => [...prev, { id: `M${Date.now()}`, label: "New Milestone", percentage: 10, status: "pending" }]);
  const removeRow = (id: string) => setRows((prev) => prev.filter((r) => r.id !== id));

  return (
    <ModalShell
      title="Edit Milestones"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          {sumInvalid && <p className="text-[11px] text-[#D32F2F]">Percentages must sum to 100% (now {sum}%).</p>}
          <button onClick={() => onSave(rows)} disabled={!canSave} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3 font-bold text-sm">Save Milestones</button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.id} className="bg-[#F7F8FA] rounded-xl p-3 border border-black/5">
            <div className="flex gap-2 mb-2">
              <input value={r.label} onChange={(e) => updateRow(r.id, { label: e.target.value })} placeholder="Label" className="flex-1 bg-white rounded-lg px-3 py-2 text-xs outline-none border border-black/5" />
              <button onClick={() => removeRow(r.id)} className="w-8 h-8 rounded-lg bg-[#FDECEA] flex items-center justify-center text-[#D32F2F] text-xs">×</button>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-[#6B7280] font-bold">%</label>
              <input type="number" value={r.percentage} onChange={(e) => updateRow(r.id, { percentage: Number(e.target.value) })} className="w-24 bg-white rounded-lg px-2 py-1.5 text-xs outline-none border border-black/5" />
              <span className="text-[11px] text-[#9CA3AF]">{r.status}</span>
            </div>
          </div>
        ))}
        <button onClick={addRow} className="border-2 border-dashed border-[#2E7D32]/30 rounded-xl py-2.5 text-xs font-bold text-[#2E7D32]">+ Add Milestone</button>
      </div>
    </ModalShell>
  );
}
