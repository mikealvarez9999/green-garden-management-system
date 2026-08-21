// =============================================================================
// src/app/auth/useIdleLogout.ts
//
// 30-minute idle logout.  Per SRS: the single authenticated user is
// auto-signed-out after 30 minutes of inactivity (mousemove / keydown /
// touchstart / pointerdown).  The Auth sign-out is performed by calling
// the `onTimeout` callback supplied by the caller.
//
// Why a callback instead of importing signOut directly?  Decoupling the
// idle detector from the auth context means tests can supply a stub, and
// the AuthGate can decide whether to nudge users with a "logging you out…"
// toast before the actual signOut.
// =============================================================================

import { useEffect, useRef } from "react";

const IDLE_MS = 30 * 60 * 1000; // 30 minutes
const ACTIVITY_EVENTS: Array<keyof DocumentEventMap> = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "pointerdown",
  "wheel",
  "scroll",
];
// Throttle activity events to once per second.  mousemove + scroll fire
// dozens of times per second — without throttling we'd reset the timer
// on every event and the idle window would never elapse under normal use,
// which is fine, but throttling keeps the DOM listener footprint small.
const ACTIVITY_THROTTLE_MS = 1000;

type Options = {
  /** Called once the idle window expires. */
  onTimeout: () => void;
  /** Override the idle window (ms). Defaults to 30 minutes. */
  idleMs?: number;
  /** When false, the hook is effectively a no-op. */
  enabled?: boolean;
};

export function useIdleLogout({
  onTimeout,
  idleMs = IDLE_MS,
  enabled = true,
}: Options) {
  const lastActivityRef = useRef<number>(Date.now());
  const timeoutRef = useRef<number | null>(null);
  // Keep the latest onTimeout in a ref so the timer loop reads the latest
  // closure without re-arming the timer on every render.
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled) {
      if (timeoutRef.current !== null) {
        window.clearInterval(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    lastActivityRef.current = Date.now();

    // Mark the user active. Throttled so we don't reset on every mousemove.
    let lastWriteAt = 0;
    const markActive = () => {
      const now = Date.now();
      if (now - lastWriteAt < ACTIVITY_THROTTLE_MS) return;
      lastWriteAt = now;
      lastActivityRef.current = now;
    };

    ACTIVITY_EVENTS.forEach((ev) =>
      document.addEventListener(ev, markActive, { passive: true }),
    );
    // "visibilitychange" so a tab returning to foreground also resets.
    document.addEventListener("visibilitychange", markActive);

    // 30-second poll — fine-grained enough to log out within a minute of
    // the window expiring while staying cheap on idle browsers.
    const interval = window.setInterval(() => {
      const idleFor = Date.now() - lastActivityRef.current;
      if (idleFor >= idleMs) {
        if (timeoutRef.current !== null) {
          window.clearInterval(timeoutRef.current);
          timeoutRef.current = null;
        }
        // Snapshot before invoking so the callback doesn't fire twice if
        // a stale interval slips through during a React strict-mode double
        // render in dev.
        onTimeoutRef.current();
      }
    }, 30_000);
    timeoutRef.current = interval;

    return () => {
      ACTIVITY_EVENTS.forEach((ev) =>
        document.removeEventListener(ev, markActive),
      );
      document.removeEventListener("visibilitychange", markActive);
      if (timeoutRef.current !== null) {
        window.clearInterval(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [enabled, idleMs]);
}
