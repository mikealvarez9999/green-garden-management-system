import { useEffect, useState } from "react";
import {
  Leaf, Eye, EyeOff, ClipboardList, FolderKanban, Package, Receipt,
  AlertTriangle, ArrowRight, TrendingUp, Clock,
} from "lucide-react";
import { InquiryModule } from "./InquiryModule";
import { ProjectsModule } from "./ProjectsModule";
import { OperationsModule } from "./OperationsModule";
import { BillingModule, ProfileScreen, type InvoiceDraft } from "./BillingModule";
import { AppBottomNav, type AppTab } from "./components/AppChrome";
import {
  inquiries as seedInquiries, quotations as seedQuotations, projects as seedProjects,
  procurementRequests as seedProcurement, supplierPOs as seedSupplierPOs, suppliers as seedSuppliers,
  inventoryItems as seedInventory, labourAssignments as seedLabour, invoices as seedInvoices,
  mushakChalans as seedMushak,
} from "./data/mockData";
import type { Inquiry, Quotation, Project } from "./types";

type AppScreen = "splash" | "login" | "dashboard" | "profile";

const fmtBDT = (n: number) => `৳${n.toLocaleString("en-BD")}`;

export default function App() {
  const [appScreen, setAppScreen] = useState<AppScreen>("splash");
  const [activeTab, setActiveTab] = useState<AppTab>("home");

  // ── Lifted global state — single source of truth across all modules ──────
  const [inquiries, setInquiries] = useState<Inquiry[]>(seedInquiries);
  const [quotations, setQuotations] = useState<Quotation[]>(seedQuotations);
  const [projects, setProjects] = useState<Project[]>(seedProjects);
  const [procurementRequests, setProcurementRequests] = useState(seedProcurement);
  const [supplierPOs] = useState(seedSupplierPOs);
  const [suppliers] = useState(seedSuppliers);
  const [inventoryItems, setInventoryItems] = useState(seedInventory);
  const [labourAssignments] = useState(seedLabour);
  const [invoices, setInvoices] = useState(seedInvoices);
  const [mushakChalans, setMushakChalans] = useState(seedMushak);

  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [invoiceDraft, setInvoiceDraft] = useState<InvoiceDraft | null>(null);

  useEffect(() => {
    setInquiries(seedInquiries);
    setQuotations(seedQuotations);
    setProjects(seedProjects);
    setProcurementRequests(seedProcurement);
    setInventoryItems(seedInventory);
    setInvoices(seedInvoices);
    setMushakChalans(seedMushak);
  }, [seedInquiries, seedQuotations, seedProjects, seedProcurement, seedInventory, seedInvoices, seedMushak]);

  function handleConvertToProject(inquiryId: string, quotationId: string) {
    const inquiry = inquiries.find((i) => i.id === inquiryId);
    const quotation = quotations.find((q) => q.id === quotationId);
    if (!inquiry || !quotation) return;
    const live = quotation.versions[quotation.versions.length - 1];
    const total = live.lineItems.reduce((s, li) => s + li.quantity * li.rate, 0);
    const isRecurring = quotation.template === "maintenance" || quotation.template === "rental";
    const id = `PRJ-${String(projects.length + 1).padStart(3, "0")}`;
    const newProject: Project = {
      id, name: `${inquiry.clientName} — ${quotation.template.charAt(0).toUpperCase() + quotation.template.slice(1)}`,
      client: inquiry.clientName, location: "Dhaka",
      billingType: isRecurring ? "recurring" : "one-time",
      status: "planning", progress: 0,
      contractValue: isRecurring ? 0 : total,
      monthlyRate: isRecurring ? total : undefined,
      supervisor: "Other", startDate: new Date().toISOString().slice(0, 10),
      sourceInquiryId: inquiryId, sourceQuotationId: quotationId,
      milestones: isRecurring ? [] : [
        { id: "M1", label: "Advance", percentage: 50, status: "pending" },
        { id: "M2", label: "50% Completion", percentage: 25, status: "pending" },
        { id: "M3", label: "Final Bill", percentage: 25, status: "pending" },
      ],
    };
    setProjects((prev) => [...prev, newProject]);
    setInquiries((prev) => prev.map((i) => i.id === inquiryId ? { ...i, convertedProjectId: id } : i));
    setFocusProjectId(id);
    setActiveTab("projects");
  }

  function handleGenerateInvoice(projectId: string, milestoneId?: string) {
    setInvoiceDraft({ projectId, milestoneId });
    setActiveTab("billing");
  }

  const openInquiriesCount = inquiries.filter((i) => i.status === "open").length;
  const activeProjects = projects.filter((p) => p.status !== "completed");
  const outstandingInvoices = invoices.filter((i) => i.status !== "paid");
  const outstandingTotal = outstandingInvoices.reduce((s, i) => s + (i.totalAmount - i.payments.reduce((ps, p) => ps + p.amount, 0)), 0);
  const lowStockItems = inventoryItems.filter((i) => i.currentStock <= i.reorderLevel);

  const renderMain = () => {
    switch (activeTab) {
      case "home":
        return (
          <HomeDashboard
            openInquiriesCount={openInquiriesCount}
            activeProjects={activeProjects}
            outstandingInvoices={outstandingInvoices}
            outstandingTotal={outstandingTotal}
            lowStockItems={lowStockItems}
            onNavigate={(tab, projectId) => { if (projectId) setFocusProjectId(projectId); setActiveTab(tab); }}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onProfileClick={() => setAppScreen("profile")}
          />
        );
      case "inquiries":
        return (
          <InquiryModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            inquiries={inquiries} setInquiries={setInquiries} quotations={quotations} setQuotations={setQuotations}
            onConvertToProject={handleConvertToProject}
          />
        );
      case "projects":
        return (
          <ProjectsModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            projects={projects} setProjects={setProjects}
            procurementRequests={procurementRequests} labourAssignments={labourAssignments} invoices={invoices}
            focusProjectId={focusProjectId} onFocusConsumed={() => setFocusProjectId(null)}
            onGenerateInvoice={handleGenerateInvoice}
          />
        );
      case "operations":
        return (
          <OperationsModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            inventoryItems={inventoryItems} setInventoryItems={setInventoryItems}
            procurementRequests={procurementRequests} setProcurementRequests={setProcurementRequests}
            supplierPOs={supplierPOs} suppliers={suppliers} projects={projects}
          />
        );
      case "billing":
        return (
          <BillingModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            invoices={invoices} setInvoices={setInvoices} projects={projects} setProjects={setProjects}
            mushakChalans={mushakChalans} setMushakChalans={setMushakChalans}
            draft={invoiceDraft} onDraftConsumed={() => setInvoiceDraft(null)}
          />
        );
    }
  };

  return (
    <div className="relative mx-auto h-[100dvh] w-full overflow-hidden bg-[#F7F8FA]" style={{ fontFamily: "'Inter', sans-serif" }}>
      {appScreen === "splash" && <SplashScreen onDone={() => setAppScreen("login")} />}
      {appScreen === "login" && <LoginScreen onLogin={() => setAppScreen("dashboard")} />}
      {(appScreen === "dashboard" || appScreen === "profile") && (
        <div className="flex flex-col md:flex-row h-full w-full overflow-hidden">
          {appScreen === "dashboard" && <AppBottomNav active={activeTab} setActive={setActiveTab} onProfileClick={() => setAppScreen("profile")} />}
          <div className="flex-1 h-full min-w-0 overflow-hidden relative">
            {appScreen === "dashboard" ? renderMain() : (
              <ProfileScreen onBack={() => setAppScreen("dashboard")} onLogout={() => { setAppScreen("login"); setActiveTab("home"); }} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Home Dashboard — rebuilt to reflect only what the system actually tracks ──

function HomeDashboard({
  openInquiriesCount, activeProjects, outstandingInvoices, outstandingTotal, lowStockItems,
  onNavigate, activeTab, setActiveTab, onProfileClick,
}: {
  openInquiriesCount: number; activeProjects: Project[]; outstandingInvoices: any[]; outstandingTotal: number; lowStockItems: any[];
  onNavigate: (tab: AppTab, projectId?: string) => void;
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
}) {
  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-black/5 px-5 pt-12 pb-5 md:pt-6 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em] mb-0.5">Green Garden Agricultural Co.</p>
            <h1 className="text-[#1A2332] text-xl font-bold">Good morning, Raisul</h1>
          </div>
          <button onClick={onProfileClick} className="w-10 h-10 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] font-bold text-xs md:hidden">MR</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        {/* This is the whole point of the system: answer these without a phone call */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <StatCard icon={<ClipboardList size={18} />} label="Open Inquiries" value={String(openInquiriesCount)} tone="amber" onClick={() => onNavigate("inquiries")} />
          <StatCard icon={<FolderKanban size={18} />} label="Active Projects" value={String(activeProjects.length)} tone="blue" onClick={() => onNavigate("projects")} />
          <StatCard icon={<Receipt size={18} />} label="Outstanding" value={fmtBDT(outstandingTotal)} tone="red" onClick={() => onNavigate("billing")} small />
          <StatCard icon={<Package size={18} />} label="Low Stock Items" value={String(lowStockItems.length)} tone="grey" onClick={() => onNavigate("operations")} />
        </div>

        {lowStockItems.length > 0 && (
          <div className="bg-[#FDECEA] rounded-2xl p-4 mb-4 flex items-start gap-3">
            <AlertTriangle size={18} className="text-[#D32F2F] shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-xs font-bold text-[#D32F2F] mb-0.5">Stock running low</p>
              <p className="text-[11px] text-[#B71C1C]">{lowStockItems.map((i) => i.name).join(", ")}</p>
            </div>
          </div>
        )}

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-[#1A2332]">Active Projects</p>
            <button onClick={() => onNavigate("projects")} className="text-[11px] font-bold text-[#2E7D32] flex items-center gap-0.5">View all <ArrowRight size={12} /></button>
          </div>
          <div className="flex flex-col gap-2">
            {activeProjects.slice(0, 3).map((p) => (
              <button key={p.id} onClick={() => onNavigate("projects", p.id)} className="bg-white rounded-2xl p-3.5 border border-black/5 flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-lg bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] shrink-0"><FolderKanban size={15} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#1A2332] truncate">{p.name}</p>
                  <p className="text-[10px] text-[#9CA3AF]">{p.status === "in-progress" ? "In Progress" : p.status === "planning" ? "Planning" : "Completed"}</p>
                </div>
                {p.billingType === "one-time" && (
                  <span className="text-[10px] font-bold text-[#2E7D32] shrink-0">{p.progress}%</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {outstandingInvoices.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-[#1A2332]">Awaiting Payment</p>
              <button onClick={() => onNavigate("billing")} className="text-[11px] font-bold text-[#2E7D32] flex items-center gap-0.5">View all <ArrowRight size={12} /></button>
            </div>
            <div className="flex flex-col gap-2">
              {outstandingInvoices.slice(0, 3).map((inv) => (
                <div key={inv.id} className="bg-white rounded-2xl p-3.5 border border-black/5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#FFF8E1] flex items-center justify-center text-[#B26A00] shrink-0"><Clock size={15} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#1A2332] truncate">{inv.id}</p>
                    <p className="text-[10px] text-[#9CA3AF]">{fmtBDT(inv.totalAmount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, tone, onClick, small }: { icon: React.ReactNode; label: string; value: string; tone: "amber" | "blue" | "red" | "grey"; onClick: () => void; small?: boolean }) {
  const tones: Record<string, string> = {
    amber: "bg-[#FFF8E1] text-[#B26A00]", blue: "bg-[#E3F2FD] text-[#1565C0]",
    red: "bg-[#FDECEA] text-[#D32F2F]", grey: "bg-[#F0F2F5] text-[#6B7280]",
  };
  return (
    <button onClick={onClick} className="bg-white rounded-2xl p-4 border border-black/5 text-left">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${tones[tone]}`}>{icon}</div>
      <p className={`font-bold text-[#1A2332] ${small ? "text-base" : "text-xl"}`}>{value}</p>
      <p className="text-[10px] text-[#9CA3AF] font-semibold">{label}</p>
    </button>
  );
}

// ─── Splash & Login ─────────────────────────────────────────────────────────

function SplashScreen({ onDone }: { onDone: () => void }) {
  useState(() => { setTimeout(onDone, 1200); return null; });
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-[#2E7D32]">
      <div className="w-20 h-20 rounded-3xl bg-white/15 flex items-center justify-center text-white mb-4">
        <Leaf size={36} />
      </div>
      <h1 className="text-white text-lg font-bold">Green Garden</h1>
      <p className="text-white/70 text-xs font-semibold tracking-wide uppercase mt-1">Agricultural Co.</p>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("raisul.islam@greengardenbd.com");
  const [password, setPassword] = useState("");

  return (
    <div className="h-full w-full flex flex-col justify-center px-8 bg-[#F7F8FA]">
      <div className="w-14 h-14 rounded-2xl bg-[#2E7D32] flex items-center justify-center text-white mb-6 shadow-lg shadow-[#2E7D32]/20">
        <Leaf size={26} />
      </div>
      <h1 className="text-[#1A2332] text-2xl font-bold mb-1">Welcome back</h1>
      <p className="text-[#6B7280] text-sm mb-8">Sign in to manage your operations.</p>

      <div className="flex flex-col gap-3 mb-2">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-sm outline-none" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Password</label>
          <div className="relative">
            <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-sm outline-none placeholder:text-[#9CA3AF]" />
            <button onClick={() => setShowPassword((v) => !v)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]">
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
      </div>

      <button onClick={onLogin} className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20 mt-6 active:scale-[0.98] transition-transform">
        Log In
      </button>
    </div>
  );
}
