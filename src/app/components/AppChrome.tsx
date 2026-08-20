import { ChevronLeft, ClipboardList, FolderKanban, Home, Leaf, Package, Receipt, X } from "lucide-react";
import type { ReactNode } from "react";

// Five real destinations, matching the SRS v2.0 module list.
// "Quick Add" (undefined-purpose FAB) has been removed; contextual "+" actions
// live inside each module instead (e.g. "New Inquiry" on the Inquiries screen).
export type AppTab = "home" | "inquiries" | "projects" | "operations" | "billing";

export function AppBackBar({ title, onBack, action }: { title: string; onBack: () => void; action?: ReactNode; }) {
  return (
    <div className="bg-white border-b border-black/5 px-5 pt-12 pb-4 flex items-center gap-3 shrink-0 md:pt-6">
      <button onClick={onBack} className="w-9 h-9 rounded-xl bg-[#F0F2F5] flex items-center justify-center shrink-0">
        <ChevronLeft size={20} className="text-[#374151]" />
      </button>
      <h1 className="flex-1 text-[#1A2332] text-base font-bold truncate">{title}</h1>
      {action}
    </div>
  );
}

export function AppBottomNav({
  active,
  setActive,
  profile = { name: "Mohammad Raisul Islam", email: "raisul.islam@greengardenbd.com", avatar: "MR" },
  onProfileClick,
}: {
  active: AppTab;
  setActive: (tab: AppTab) => void;
  profile?: { name: string; email: string; avatar: string; };
  onProfileClick?: () => void;
}) {
  const tabs: { id: AppTab; label: string; icon: ReactNode }[] = [
    { id: "home", label: "Home", icon: <Home size={22} /> },
    { id: "inquiries", label: "Inquiries", icon: <ClipboardList size={22} /> },
    { id: "projects", label: "Projects", icon: <FolderKanban size={22} /> },
    { id: "operations", label: "Operations", icon: <Package size={22} /> },
    { id: "billing", label: "Billing", icon: <Receipt size={22} /> },
  ];

  return (
    <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-black/5 flex items-center justify-around px-1 pb-6 pt-2 z-50 md:relative md:top-0 md:bottom-auto md:left-auto md:right-auto md:w-64 md:h-full md:border-r md:border-t-0 md:flex-col md:justify-start md:items-stretch md:px-4 md:py-6 md:gap-1.5 shrink-0">
      {/* Brand Logo - Desktop Only */}
      <div className="hidden md:flex items-center gap-3 px-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-[#2E7D32] flex items-center justify-center text-white shadow-md shadow-[#2E7D32]/20">
          <Leaf size={20} />
        </div>
        <div>
          <h2 className="text-[#1A2332] text-sm font-bold leading-tight">Green Garden</h2>
          <p className="text-[#9CA3AF] text-[9px] uppercase font-bold tracking-wider">Agricultural Co.</p>
        </div>
      </div>

      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            className={`
              flex transition-all active:scale-95
              flex-col items-center gap-1 flex-1 pt-1
              md:flex-row md:items-center md:gap-3 md:flex-initial md:w-full md:px-4 md:py-3 md:rounded-xl md:pt-3
              ${isActive
                ? "text-[#2E7D32] md:bg-[#E8F5E9] font-bold"
                : "text-[#9CA3AF] hover:text-[#1A2332] md:hover:bg-[#F0F2F5] font-medium"
              }
            `}
          >
            <div className="shrink-0">{tab.icon}</div>
            <span className="text-[10px] md:text-sm font-semibold transition-colors">{tab.label}</span>
            {isActive && <div className="w-1 h-1 rounded-full bg-[#2E7D32] md:hidden" />}
          </button>
        );
      })}

      {/* User Profile Card - Desktop Only */}
      <button
        onClick={onProfileClick}
        className="hidden md:flex items-center gap-3 px-3 py-3 mt-auto border-t border-black/5 text-left w-full hover:bg-[#F0F2F5] transition-colors rounded-xl outline-none"
      >
        <div className="w-9 h-9 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#2E7D32] font-bold text-xs shrink-0">
          {profile.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#1A2332] truncate">{profile.name}</p>
          <p className="text-[9px] text-[#9CA3AF] truncate">{profile.email}</p>
        </div>
      </button>
    </div>
  );
}

export function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="w-14 h-14 rounded-2xl bg-[#F0F2F5] flex items-center justify-center text-[#9CA3AF] mb-4">
        {icon}
      </div>
      <h3 className="text-[#1A2332] font-bold text-sm mb-1">{title}</h3>
      <p className="text-[#6B7280] text-xs max-w-[240px] leading-relaxed mb-4">{message}</p>
      {action}
    </div>
  );
}

export function StatusPill({ label, tone }: { label: string; tone: "green" | "amber" | "red" | "grey" | "blue" }) {
  const tones: Record<string, string> = {
    green: "bg-[#E8F5E9] text-[#2E7D32]",
    amber: "bg-[#FFF8E1] text-[#B26A00]",
    red: "bg-[#FDECEA] text-[#D32F2F]",
    grey: "bg-[#F0F2F5] text-[#6B7280]",
    blue: "bg-[#E3F2FD] text-[#1565C0]",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${tones[tone]}`}>
      {label}
    </span>
  );
}

export function ModalShell({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="absolute inset-0 z-[60] bg-black/35 backdrop-blur-[2px] flex items-end md:items-center justify-center" onClick={onClose}>
      <div
        className="w-full md:max-w-lg bg-white rounded-t-[28px] md:rounded-[28px] shadow-2xl border border-black/5 max-h-[88%] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-3 border-b border-black/5 flex items-center justify-between shrink-0">
          <h3 className="text-[#1A2332] text-base font-bold">{title}</h3>
          <button onClick={onClose} className="w-9 h-9 rounded-xl bg-[#F0F2F5] flex items-center justify-center">
            <X size={18} className="text-[#6B7280]" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "none" }}>
          {children}
        </div>
        {footer && <div className="px-5 py-4 border-t border-black/5 shrink-0">{footer}</div>}
      </div>
    </div>
  );
}
