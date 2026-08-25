import { useEffect, useState } from "react";
import {
  Leaf, Eye, EyeOff, ClipboardList, FolderKanban, Package, Receipt,
  AlertTriangle, ArrowRight, TrendingUp, Clock, Loader2, RefreshCw,
} from "lucide-react";
import { InquiryModule } from "./InquiryModule";
import { ProjectsModule } from "./ProjectsModule";
import { OperationsModule } from "./OperationsModule";
import { BillingModule, ProfileScreen, type InvoiceDraft } from "./BillingModule";
import { AppBottomNav, type AppTab } from "./components/AppChrome";
import { AuthGate, useAuth } from "./auth";
import { useResource } from "./lib/useResource";
import {
  listInquiries, updateInquiry, createQuotation, nextQuotationId,
  listProjects, createProject, nextProjectId, listInvoices,
  listInventoryItems, listProcurementRequests, listMushak,
  listSupplierPOs, listSuppliers, listLabour, listQuotations,
} from "./lib/queries";
import type { Project, Quotation } from "./types";

type AppScreen = "dashboard" | "profile";

const fmtBDT = (n: number) => `৳${n.toLocaleString("en-BD")}`;

export default function App() {
  const [appScreen, setAppScreen] = useState<AppScreen>("dashboard");
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const { user, signOut } = useAuth();

  // ── Cross-module shared resources (server-backed via useResource) ───────
  const inquiriesR = useResource("inquiries", listInquiries);
  const quotationsR = useResource("quotations", listQuotations);
  const projectsR = useResource("projects", listProjects);
  const invoicesR = useResource("invoices", listInvoices);
  const inventoryR = useResource("inventory", listInventoryItems);
  // Touch these so the caches hydrate even when their tab isn't open yet.
  useResource("suppliers", listSuppliers);
  useResource("supplierPOs", listSupplierPOs);
  useResource("procurement", listProcurementRequests);
  useResource("labour", listLabour);
  useResource("mushak", listMushak);

  // Dashboard readiness: only render the dashboard once every channel it
  // depends on has finished its first fetch. Sub-modules have their own
  // internal loading states, so we keep this gate scoped to "home".
  //
  // Failsafe: if any channel stalls (network drop, RLS misconfig, slow DNS),
  // the gate would otherwise lock the dashboard on a skeleton forever. We
  // arm a 5-second "best-effort ready" flag so the dashboard always renders
  // with whatever data did arrive — partial hydration is strictly better
  // than a permanent spinner.
  const dashboardChannels = [inquiriesR, projectsR, invoicesR, inventoryR];
  const channelsFullyReady = dashboardChannels.every(
    (r) => r.hydrated && !r.loading,
  );
  const [readyFailsafe, setReadyFailsafe] = useState(false);
  useEffect(() => {
    if (channelsFullyReady) {
      setReadyFailsafe(false);
      return;
    }
    const t = setTimeout(() => setReadyFailsafe(true), 5000);
    return () => clearTimeout(t);
  }, [channelsFullyReady]);
  const dashboardReady = channelsFullyReady || readyFailsafe;
  const failedChannels = dashboardChannels.filter((r) => r.hydrated && r.error);
  const dashboardError =
    failedChannels.length > 0
      ? `${failedChannels.length} of ${dashboardChannels.length} channels failed: ${
          failedChannels.map((r) => r.error).filter(Boolean).join("; ")
        }`
      : null;
  const partialHydration =
    readyFailsafe && !channelsFullyReady && failedChannels.length === 0;

  function refreshDashboard() {
    setReadyFailsafe(false);
    void Promise.all(dashboardChannels.map((r) => r.refresh()));
  }

  async function handleLogout() {
    const res = await signOut();
    if (!res.ok) {
      // Surface to console; AuthGate will still treat the session as gone
      // because onAuthStateChange fires from the signOut() call.
      console.error("[auth] signOut failed:", res.message);
    }
    setAppScreen("dashboard");
    setActiveTab("home");
  }

  const [focusProjectId, setFocusProjectId] = useState<string | null>(null);
  const [invoiceDraft, setInvoiceDraft] = useState<InvoiceDraft | null>(null);

  async function handleConvertToProject(inquiryId: string, quotationId: string) {
    const inquiry = inquiriesR.data.find((i) => i.id === inquiryId);
    const quotation = quotationsR.data.find((q) => q.id === quotationId);
    if (!inquiry || !quotation) return;

    const live = quotation.versions[quotation.versions.length - 1];
    const subtotal = live.lineItems.reduce((s, li) => s + li.quantity * li.rate, 0);
    const vat = Math.round(subtotal * 0.05);
    const total = subtotal + vat;
    const isRecurring = quotation.template === "maintenance" || quotation.template === "rental";
    const projectName =
      `${inquiry.clientName} — ${quotation.template.charAt(0).toUpperCase()}${quotation.template.slice(1)}`;
    const idRes = await nextProjectId();
    if (idRes.error || !idRes.data) {
      console.error("[projects] nextProjectId failed:", idRes.error?.message);
      return;
    }
    const projectId = idRes.data;

    const result = await createProject({
      id: projectId,
      name: projectName,
      client: inquiry.clientName,
      location: "Dhaka",
      billingType: isRecurring ? "recurring" : "one-time",
      status: "planning",
      progress: 0,
      contractValue: isRecurring ? 0 : total,
      monthlyRate: isRecurring ? total : undefined,
      supervisor: "Other",
      startDate: new Date().toISOString().slice(0, 10),
      sourceInquiryId: inquiryId,
      sourceQuotationId: quotationId,
      milestones: isRecurring ? [] : [
        { id: "M1", label: "Advance", percentage: 50, status: "pending" },
        { id: "M2", label: "50% Completion", percentage: 25, status: "pending" },
        { id: "M3", label: "Final Bill", percentage: 25, status: "pending" },
      ],
    });

    if (result.error || !result.data) {
      console.error("[projects] createProject failed:", result.error?.message);
      return;
    }

    await updateInquiry(inquiryId, { convertedProjectId: result.data.id });
    await Promise.all([inquiriesR.refresh(), projectsR.refresh()]);

    setFocusProjectId(result.data.id);
    setActiveTab("projects");
  }

  async function handleCreateQuotation(
    inquiryId: string,
    template: Quotation["template"],
    lineItems: { description: string; quantity: number; rate: number }[],
    termsNotes: string,
  ): Promise<{ ok: boolean; message?: string; id?: string }> {
    const idRes = await nextQuotationId();
    if (idRes.error || !idRes.data) {
      return { ok: false, message: idRes.error?.message ?? "Could not generate quotation ID." };
    }
    const id = idRes.data;
    const result = await createQuotation({
      id,
      inquiryId,
      template,
      initialVersion: {
        version: 1,
        createdDate: new Date().toISOString().slice(0, 10),
        termsNotes,
        status: "draft",
        lineItems,
      },
    });
    if (result.error || !result.data) {
      return { ok: false, message: result.error?.message ?? "Could not create quotation." };
    }
    await Promise.all([quotationsR.refresh(), inquiriesR.refresh()]);
    return { ok: true, id };
  }

  function handleGenerateInvoice(projectId: string, milestoneId?: string) {
    setInvoiceDraft({ projectId, milestoneId });
    setActiveTab("billing");
  }

  const openInquiriesCount = inquiriesR.data.filter((i) => i.status === "open").length;
  const activeProjects = projectsR.data.filter((p) => p.status !== "completed");
  const outstandingInvoices = invoicesR.data.filter((i) => i.status !== "paid");
  const outstandingTotal = outstandingInvoices.reduce(
    (s, i) => s + (i.totalAmount - i.payments.reduce((ps, p) => ps + p.amount, 0)),
    0,
  );
  const lowStockItems = inventoryR.data.filter((i) => i.currentStock <= i.reorderLevel);

  const renderMain = () => {
    switch (activeTab) {
      case "home":
        if (!dashboardReady) return <DashboardSkeleton />;
        if (dashboardError)
          return (
            <DashboardErrorBanner
              message={dashboardError}
              onRetry={refreshDashboard}
            />
          );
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
            partialHydration={partialHydration}
          />
        );
      case "inquiries":
        return (
          <InquiryModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            onConvertToProject={handleConvertToProject}
            onCreateQuotation={handleCreateQuotation}
          />
        );
      case "projects":
        return (
          <ProjectsModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            focusProjectId={focusProjectId} onFocusConsumed={() => setFocusProjectId(null)}
            onGenerateInvoice={handleGenerateInvoice}
          />
        );
      case "operations":
        return (
          <OperationsModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
          />
        );
      case "billing":
        return (
          <BillingModule
            activeTab={activeTab} setActiveTab={setActiveTab} onProfileClick={() => setAppScreen("profile")}
            draft={invoiceDraft} onDraftConsumed={() => setInvoiceDraft(null)}
          />
        );
    }
  };

  return (
    <AuthGate fallback={<LoginScreen />}>
      <div className="relative mx-auto h-[100dvh] w-full overflow-hidden bg-[#F7F8FA]" style={{ fontFamily: "'Inter', sans-serif" }}>
        {(appScreen === "dashboard" || appScreen === "profile") && (
          <div className="flex flex-col md:flex-row h-full w-full overflow-hidden">
            {appScreen === "dashboard" && (
              <AppBottomNav
                active={activeTab}
                setActive={setActiveTab}
                onProfileClick={() => setAppScreen("profile")}
                profile={profileForNav(user)}
              />
            )}
            <div className="flex-1 h-full min-w-0 overflow-hidden relative">
              {appScreen === "dashboard" ? renderMain() : (
                <ProfileScreen onBack={() => setAppScreen("dashboard")} onLogout={() => { void handleLogout(); }} />
              )}
            </div>
          </div>
        )}
      </div>
    </AuthGate>
  );
}

/** Map the Supabase user onto the nav profile shape. */
function profileForNav(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null) {
  const fullName =
    (user?.user_metadata?.full_name as string | undefined) ??
    (user?.email ? user.email.split("@")[0] : "Admin");
  const avatar = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("") || "AD";
  return {
    name: fullName,
    email: user?.email ?? "admin@greengarden.local",
    avatar,
  };
}

// ─── Home Dashboard skeleton + error states ────────────────────────────────
//
// These render while the 5 channels the dashboard depends on (inquiries,
// projects, invoices, inventory, suppliers) are still hydrating from
// Supabase. We deliberately show shape, not content — the user sees the
// final layout materialise, which is much less jarring than a flash of
// "0/0/0" followed by real numbers.

function SkeletonBar({ w = "w-full", h = "h-3" }: { w?: string; h?: string }) {
  return <div className={`${w} ${h} rounded-md bg-[#EEF0F3] animate-pulse`} />;
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-black/5 px-5 pt-12 pb-5 md:pt-6 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <SkeletonBar w="w-32" h="h-2" />
            <div className="h-2" />
            <SkeletonBar w="w-44" h="h-5" />
          </div>
          <div className="w-10 h-10 rounded-full bg-[#EEF0F3] animate-pulse md:hidden" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <div className="flex items-center gap-2 text-[11px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em] mb-3">
          <Loader2 size={12} className="animate-spin" />
          Loading your dashboard…
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-2xl p-4 border border-black/5">
              <div className="w-9 h-9 rounded-xl bg-[#EEF0F3] animate-pulse mb-3" />
              <SkeletonBar w="w-12" h="h-5" />
              <div className="h-1.5" />
              <SkeletonBar w="w-20" h="h-2" />
            </div>
          ))}
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <SkeletonBar w="w-28" h="h-3" />
            <SkeletonBar w="w-12" h="h-2" />
          </div>
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white rounded-2xl p-3.5 border border-black/5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EEF0F3] animate-pulse" />
                <div className="flex-1">
                  <SkeletonBar w="w-3/4" h="h-3" />
                  <div className="h-1.5" />
                  <SkeletonBar w="w-1/3" h="h-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-black/5 px-5 pt-12 pb-5 md:pt-6 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-[0.18em] mb-0.5">
              Green Garden Agricultural Co.
            </p>
            <h1 className="text-[#1A2332] text-xl font-bold">Good morning, Raisul</h1>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
        <div className="bg-[#FDECEA] rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-[#D32F2F] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-xs font-bold text-[#D32F2F] mb-0.5">
              Couldn't load dashboard
            </p>
            <p className="text-[11px] text-[#B71C1C] mb-3">{message}</p>
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 bg-[#D32F2F] text-white text-[11px] font-bold rounded-lg px-3 py-1.5 active:scale-[0.97] transition-transform"
            >
              <RefreshCw size={12} />
              Retry
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Home Dashboard — rebuilt to reflect only what the system actually tracks ──

function HomeDashboard({
  openInquiriesCount, activeProjects, outstandingInvoices, outstandingTotal, lowStockItems,
  onNavigate, activeTab, setActiveTab, onProfileClick, partialHydration,
}: {
  openInquiriesCount: number; activeProjects: Project[]; outstandingInvoices: any[]; outstandingTotal: number; lowStockItems: any[];
  onNavigate: (tab: AppTab, projectId?: string) => void;
  activeTab: AppTab; setActiveTab: (t: AppTab) => void; onProfileClick: () => void;
  partialHydration?: boolean;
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
        {partialHydration && (
          <div className="bg-[#FFF8E1] rounded-2xl p-3 mb-3 flex items-start gap-2">
            <Clock size={14} className="text-[#B26A00] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#7A4A00] leading-snug">
              Some data is still loading. Numbers below are best-effort and will refresh automatically.
            </p>
          </div>
        )}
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

// ─── Login ──────────────────────────────────────────────────────────────────

function LoginScreen() {
  const { signIn } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) setError(res.message);
    else {
      // Force reload so dashboard channels hydrate with authenticated session
      // (avoids the "some data is still loading" state right after login)
      window.location.reload();
    }
  }

  return (
    <div className="h-full w-full flex flex-col justify-center px-8 bg-[#F7F8FA]">
      <div className="w-14 h-14 rounded-2xl bg-[#2E7D32] flex items-center justify-center text-white mb-6 shadow-lg shadow-[#2E7D32]/20">
        <Leaf size={26} />
      </div>
      <h1 className="text-[#1A2332] text-2xl font-bold mb-1">Welcome back</h1>
      <p className="text-[#6B7280] text-sm mb-8">Sign in to manage your operations.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 mb-2">
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Email</label>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-sm outline-none"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-[#6B7280] mb-1.5 block">Password</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-white border border-black/10 rounded-xl px-4 py-3 text-sm outline-none placeholder:text-[#9CA3AF]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-[11px] font-bold text-[#D32F2F] mt-1" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#2E7D32] text-white rounded-xl py-3.5 font-bold text-sm shadow-md shadow-[#2E7D32]/20 mt-6 active:scale-[0.98] transition-transform disabled:opacity-60 disabled:active:scale-100"
        >
          {submitting ? "Signing in…" : "Log In"}
        </button>
      </form>
    </div>
  );
}
