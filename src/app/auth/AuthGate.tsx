// =============================================================================
// src/app/auth/AuthGate.tsx
//
// Wraps the authenticated portion of the app.  Children render only when
// there is a live session.  Otherwise:
//   - On initial load (loading=true) a thin splash is shown.
//   - Otherwise children render the supplied `fallback` (the LoginScreen).
// =============================================================================

import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { useIdleLogout } from "./useIdleLogout";

type Props = {
  children: ReactNode;
  /** Rendered when there's no active session (typically <LoginScreen />). */
  fallback: ReactNode;
};

export function AuthGate({ children, fallback }: Props) {
  const { user, loading, signOut } = useAuth();

  // 30-minute idle logout.  Only active while signed in.
  useIdleLogout({
    enabled: Boolean(user),
    onTimeout: () => {
      void signOut();
    },
  });

  if (loading) {
    return <SplashShell />;
  }
  if (!user) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

function SplashShell() {
  // Reuses the project's green brand so the very first paint looks
  // intentional rather than a blank white flash.
  return (
    <div className="h-full w-full flex flex-col items-center justify-center bg-[#2E7D32] text-white">
      <div className="w-16 h-16 rounded-2xl bg-white/15" />
      <p className="text-[11px] uppercase tracking-widest font-bold mt-4 opacity-80">
        Loading…
      </p>
    </div>
  );
}
