import { useState } from "react";
import {
  Search, ChevronRight, Package, ShoppingCart, Truck, Plus, AlertTriangle,
  Phone,
} from "lucide-react";
import { AppBackBar, EmptyState, StatusPill, ModalShell, type AppTab } from "./components/AppChrome";
import type { Project } from "./types";
import { useResource } from "./lib/useResource";
import {
  listInventoryItems, listProcurementRequests, listSupplierPOs, listSuppliers,
  listProjects, addInventoryTransaction, createProcurementRequest, nextProcurementId,
  updateSupplierPO,
} from "./lib/queries";

type Section = "inventory" | "procurement" | "suppliers";
type Route = "list" | "inventory-detail" | "new-procurement" | "supplier-detail";

export function OperationsModule({
  activeTab, setActiveTab, onProfileClick,
}: {
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
}) {
  // Server-backed resources, shared with the rest of the app.
  const inventoryR = useResource("inventory", listInventoryItems);
  const procurementR = useResource("procurement", listProcurementRequests);
  const supplierPOR = useResource("supplierPOs", listSupplierPOs);
  const suppliersR = useResource("suppliers", listSuppliers);
  const projectsR = useResource("projects", listProjects);

  const inventoryItems = inventoryR.data;
  const procurementRequests = procurementR.data;
  const supplierPOs = supplierPOR.data;
  const suppliers = suppliersR.data;
  const projects = projectsR.data;

  const [section, setSection] = useState<Section>("inventory");
  const [route, setRoute] = useState<Route>("list");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [search, setSearch] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedItem = inventoryItems.find((i) => i.id === selectedItemId) || null;
  const selectedSupplier = suppliers.find((s) => s.id === selectedSupplierId) || null;

  async function handleAdjustStock(qty: number, reason: string) {
    if (!selectedItemId) return;
    setSubmitError(null);
    setSubmitting(true);
    const res = await addInventoryTransaction({
      itemId: selectedItemId,
      type: "adjustment",
      quantity: qty,
      date: new Date().toISOString().slice(0, 10),
      reason,
    });
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    await inventoryR.refresh();
    setShowAdjustModal(false);
  }

  async function handleNewProcurement(projectId: string, materials: { name: string; quantity: string }[]) {
    const idRes = await nextProcurementId();
    if (idRes.error || !idRes.data) {
      setSubmitError(idRes.error?.message ?? "Could not generate procurement ID.");
      return;
    }
    const id = idRes.data;
    setSubmitError(null);
    setSubmitting(true);
    const res = await createProcurementRequest({
      id,
      projectId,
      materials,
      date: new Date().toISOString().slice(0, 10),
      status: "pending",
    });
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    await procurementR.refresh();
    setRoute("list");
    setSection("procurement");
  }

  async function handleIssueStock(itemId: string, projectId: string, quantity: number, reason: string) {
    setSubmitError(null);
    setSubmitting(true);
    const res = await addInventoryTransaction({
      itemId,
      type: "deduction",
      quantity,
      date: new Date().toISOString().slice(0, 10),
      reason,
      projectId,
    } as unknown as Parameters<typeof addInventoryTransaction>[0]);
    setSubmitting(false);
    if (res.error) {
      setSubmitError(res.error.message);
      return;
    }
    await inventoryR.refresh();
    setShowIssueModal(false);
  }

  async function handleMarkSPOReceived(poId: string) {
    const po = supplierPOs.find((p) => p.id === poId);
    if (!po || po.status === "received") return;
    setSubmitError(null);
    setSubmitting(true);
    const res = await updateSupplierPO(poId, { status: "received" });
    if (res.error) {
      setSubmitting(false);
      setSubmitError(res.error.message);
      return;
    }
    // Auto-increase inventory for each item in the PO
    for (const item of po.items) {
      const qty = parseFloat(item.quantity);
      if (!Number.isFinite(qty) || qty <= 0) continue;
      // Find matching inventory item by name (fuzzy)
      const invItem = inventoryItems.find((it) => it.name.toLowerCase() === item.name.toLowerCase());
      if (!invItem) continue;
      await addInventoryTransaction({
        itemId: invItem.id,
        type: "addition",
        quantity: qty,
        date: new Date().toISOString().slice(0, 10),
        reason: `Received via ${po.id} from ${suppliers.find((s) => s.id === po.supplierId)?.name ?? po.supplierId}`,
        spoId: po.id,
      } as unknown as Parameters<typeof addInventoryTransaction>[0]);
    }
    setSubmitting(false);
    await Promise.all([supplierPOR.refresh(), inventoryR.refresh()]);
  }

  // ── SUB-DETAIL ROUTES ───────────────────────────────────────────────────
  if (route === "inventory-detail" && selectedItem) {
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selectedItem.name} onBack={() => setRoute("list")} />
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4 text-center">
            <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wide mb-1">Current Stock</p>
            <p className="text-3xl font-bold text-[#1A2332]">{selectedItem.currentStock} <span className="text-sm text-[#9CA3AF] font-normal">{selectedItem.unit}</span></p>
            {selectedItem.currentStock <= selectedItem.reorderLevel && (
              <div className="flex items-center justify-center gap-1.5 text-[#D32F2F] text-[11px] font-bold mt-2">
                <AlertTriangle size={12} /> Below reorder level ({selectedItem.reorderLevel})
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button onClick={() => setShowAdjustModal(true)} className="w-full bg-[#F0F2F5] text-[#1A2332] rounded-xl py-3 font-bold text-xs">Manual Adjustment</button>
            <button onClick={() => setShowIssueModal(true)} className="w-full bg-[#2E7D32] text-white rounded-xl py-3 font-bold text-xs">Issue to Project</button>
          </div>
          {submitError && <div className="mb-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2">{submitError}</div>}
          <p className="text-xs font-bold text-[#1A2332] mb-2">Transaction History</p>
          <div className="flex flex-col gap-2">
            {[...selectedItem.transactions].reverse().map((t) => (
              <div key={t.id} className="bg-white rounded-xl p-3 border border-black/5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#1A2332]">{t.reason}</p>
                  <p className="text-[10px] text-[#9CA3AF]">{t.date}</p>
                </div>
                <p className={`text-sm font-bold ${t.quantity >= 0 ? "text-[#2E7D32]" : "text-[#D32F2F]"}`}>{t.quantity >= 0 ? "+" : ""}{t.quantity}</p>
              </div>
            ))}
          </div>
        </div>
        {showAdjustModal && <StockAdjustModal onClose={() => setShowAdjustModal(false)} onSave={handleAdjustStock} />}
        {showIssueModal && selectedItem && (
          <IssueStockModal
            itemName={selectedItem.name}
            projects={projects}
            onClose={() => setShowIssueModal(false)}
            onSave={(projectId, qty, reason) => handleIssueStock(selectedItem.id, projectId, qty, reason)}
          />
        )}
      </div>
    );
  }

  if (route === "new-procurement") {
    return <NewProcurementForm projects={projects} onBack={() => setRoute("list")} onSubmit={handleNewProcurement} />;
  }

  if (route === "supplier-detail" && selectedSupplier) {
    const relatedPOs = supplierPOs.filter((po) => po.supplierId === selectedSupplier.id);
    return (
      <div className="flex flex-col h-full">
        <AppBackBar title={selectedSupplier.name} onBack={() => setRoute("list")} />
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          <div className="bg-white rounded-2xl p-4 border border-black/5 mb-4">
            <div className="flex items-center gap-2 text-xs text-[#374151] mb-1"><Phone size={14} className="text-[#9CA3AF]" /> {selectedSupplier.phone}</div>
            <p className="text-xs text-[#6B7280]">Contact: {selectedSupplier.contactPerson}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {selectedSupplier.categories.map((c) => <span key={c} className="bg-[#F0F2F5] text-[#6B7280] text-[10px] font-bold px-2 py-1 rounded-full">{c}</span>)}
            </div>
          </div>
          <p className="text-xs font-bold text-[#1A2332] mb-2">Purchase Order History</p>
          <div className="flex flex-col gap-2">
            {relatedPOs.map((po) => (
              <div key={po.id} className="bg-white rounded-xl p-3 border border-black/5">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold text-[#1A2332]">{po.id}</p>
                  <StatusPill label={po.status.replace("-", " ")} tone={po.status === "received" ? "green" : po.status === "partially-received" ? "amber" : "grey"} />
                </div>
                <p className="text-[11px] text-[#6B7280]">৳{po.cost.toLocaleString("en-BD")} · {po.date}</p>
                {po.status !== "received" && po.status !== "cancelled" && (
                  <button onClick={() => handleMarkSPOReceived(po.id)} disabled={submitting} className="mt-2 w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-lg py-2 text-xs font-bold">Mark as Received</button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── SECTION LIST ─────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-black/5 px-5 pt-12 pb-4 md:pt-6 shrink-0">
        <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em] mb-1">Green Garden</p>
        <h1 className="text-[#1A2332] text-xl font-bold mb-4">Operations</h1>
        <div className="flex gap-2">
          {([["inventory", "Inventory", Package], ["procurement", "Procurement", ShoppingCart], ["suppliers", "Suppliers", Truck]] as [Section, string, any][]).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setSection(id)} className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${section === id ? "bg-[#2E7D32] text-white" : "bg-[#F0F2F5] text-[#6B7280]"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        {section === "inventory" && (
          <div className="flex flex-col gap-3">
            {inventoryItems.map((item) => (
              <button key={item.id} onClick={() => { setSelectedItemId(item.id); setRoute("inventory-detail"); }} className="bg-white rounded-2xl p-4 border border-black/5 flex items-center gap-3 text-left">
                <div className="w-11 h-11 rounded-xl bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] shrink-0"><Package size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A2332] truncate">{item.name}</p>
                  <p className="text-xs text-[#9CA3AF]">{item.category}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-bold ${item.currentStock <= item.reorderLevel ? "text-[#D32F2F]" : "text-[#1A2332]"}`}>{item.currentStock}</p>
                  <p className="text-[10px] text-[#9CA3AF]">{item.unit}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {section === "procurement" && (
          <div className="flex flex-col gap-3">
            <button onClick={() => setRoute("new-procurement")} className="w-full border-2 border-dashed border-[#2E7D32]/30 rounded-xl py-3 text-xs font-bold text-[#2E7D32] flex items-center justify-center gap-1.5 mb-1">
              <Plus size={14} /> New Procurement Request
            </button>
            {procurementRequests.length === 0 ? (
              <EmptyState icon={<ShoppingCart size={22} />} title="No procurement requests" message="Requests raised against projects will appear here." />
            ) : procurementRequests.map((r) => {
              const project = projects.find((p) => p.id === r.projectId);
              return (
                <div key={r.id} className="bg-white rounded-2xl p-4 border border-black/5">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-bold text-[#1A2332]">{r.id}</p>
                    <StatusPill label={r.status} tone={r.status === "fulfilled" ? "green" : r.status === "ordered" ? "blue" : "amber"} />
                  </div>
                  <p className="text-[11px] text-[#9CA3AF] mb-2">{project?.name || r.projectId}</p>
                  {r.materials.map((m, i) => <p key={i} className="text-xs text-[#6B7280]">{m.name} — {m.quantity}</p>)}
                </div>
              );
            })}
          </div>
        )}

        {section === "suppliers" && (
          <div className="flex flex-col gap-3">
            {suppliers.map((s) => (
              <button key={s.id} onClick={() => { setSelectedSupplierId(s.id); setRoute("supplier-detail"); }} className="bg-white rounded-2xl p-4 border border-black/5 flex items-center gap-3 text-left">
                <div className="w-11 h-11 rounded-xl bg-[#E3F2FD] flex items-center justify-center text-[#1565C0] font-bold text-sm shrink-0">{s.name.slice(0, 2).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1A2332] truncate">{s.name}</p>
                  <p className="text-xs text-[#9CA3AF] truncate">{s.categories.join(", ")}</p>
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

function StockAdjustModal({ onClose, onSave }: { onClose: () => void; onSave: (qty: number, reason: string) => void }) {
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const numQty = Number(qty);
  return (
    <ModalShell
      title="Manual Stock Adjustment"
      onClose={onClose}
      footer={<button onClick={() => onSave(numQty, reason)} disabled={!qty || !reason} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3 font-bold text-sm">Save Adjustment</button>}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Quantity Change (use negative for reduction)</label>
          <input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. -4" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Reason (required)</label>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. Damaged during storage" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" />
        </div>
      </div>
    </ModalShell>
  );
}

function IssueStockModal({ itemName, projects, onClose, onSave }: { itemName: string; projects: Project[]; onClose: () => void; onSave: (projectId: string, qty: number, reason: string) => void }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || "");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const numQty = Number(qty);
  const canSave = projectId && Number.isFinite(numQty) && numQty > 0 && reason.trim();
  return (
    <ModalShell
      title={`Issue ${itemName}`}
      onClose={onClose}
      footer={<button onClick={() => onSave(projectId, numQty, reason)} disabled={!canSave} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3 font-bold text-sm">Issue Stock</button>}
    >
      <div className="flex flex-col gap-3">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Project</label>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Quantity to Issue</label>
          <input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 5" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1 block">Reason</label>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="e.g. Issued to Uttara project for paver blocks" className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none resize-none placeholder:text-[#9CA3AF]" />
        </div>
      </div>
    </ModalShell>
  );
}

function NewProcurementForm({ projects, onBack, onSubmit }: {
  projects: Project[]; onBack: () => void; onSubmit: (projectId: string, materials: { name: string; quantity: string }[]) => void;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id || "");
  const [materials, setMaterials] = useState<{ name: string; quantity: string }[]>([{ name: "", quantity: "" }]);

  const addRow = () => setMaterials((prev) => [...prev, { name: "", quantity: "" }]);
  const updateRow = (i: number, patch: Partial<{ name: string; quantity: string }>) =>
    setMaterials((prev) => prev.map((m, idx) => idx === i ? { ...m, ...patch } : m));

  const canSubmit = projectId && materials.some((m) => m.name.trim());

  return (
    <div className="flex flex-col h-full">
      <AppBackBar title="New Procurement Request" onBack={onBack} />
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Project</label>
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none mb-4">
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>

        <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Materials Required</label>
        <div className="flex flex-col gap-2 mb-2">
          {materials.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input value={m.name} onChange={(e) => updateRow(i, { name: e.target.value })} placeholder="Material name" className="flex-1 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
              <input value={m.quantity} onChange={(e) => updateRow(i, { quantity: e.target.value })} placeholder="Qty" className="w-24 bg-[#F0F2F5] rounded-xl px-3 py-2.5 text-sm outline-none placeholder:text-[#9CA3AF]" />
            </div>
          ))}
        </div>
        <button onClick={addRow} className="text-[11px] font-bold text-[#2E7D32]">+ Add Material</button>
      </div>
      <div className="px-5 py-4 border-t border-black/5 shrink-0">
        <button disabled={!canSubmit} onClick={() => onSubmit(projectId, materials.filter((m) => m.name.trim()))} className="w-full bg-[#2E7D32] disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20">
          Submit Request
        </button>
      </div>
    </div>
  );
}
