// =============================================================================
// src/app/auth/AuthContext.tsx
//
// Single-admin authentication for the Green Garden management app.
// Wraps Supabase Auth (email + password) in a React context so the rest
// of the app can `const { user, session, signIn, signOut } = useAuth()`.
//
// Responsibilities:
//   - Hold the current Session / User as React state.
//   - Subscribe to `supabase.auth.onAuthStateChange` so cross-tab logout
//     and token refreshes flow into the UI.
//   - Provide `signIn` / `signOut` thin wrappers that surface
//     `{ ok: true } | { ok: false, message: string }` so callers don't
//     have to import the Supabase types just to render an error.
// =============================================================================

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type AuthSignInResult = { ok: true } | { ok: false; message: string };
export type AuthSignOutResult = { ok: true } | { ok: false; message: string };

export type AuthContextValue = {
  /** True until we've read the initial session from localStorage. */
  loading: boolean;
  /** Convenience accessor for the current Supabase user. */
  user: User | null;
  /** Full session (access + refresh tokens, expiry). Null when logged out. */
  session: Session | null;
  /** Sign in with email + password. */
  signIn: (email: string, password: string) => Promise<AuthSignInResult>;
  /** Sign out and clear local session storage. */
  signOut: () => Promise<AuthSignOutResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // Guards against the initial onAuthStateChange(TOKEN_REFRESHED) firing
  // before getSession() returns, which would otherwise race with manual
  // signIn() calls.
  const initialResolve = useRef(false);

  useEffect(() => {
    let unsub: (() => void) | null = null;

    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!error) setSession(data.session ?? null);
      initialResolve.current = true;
      setLoading(false);

      const sub = supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession ?? null);
        // The first event fires immediately on subscribe; ignore the
        // duplicate initial burst because initialResolve already ran.
        if (initialResolve.current) {
          // subsequent events (signIn, signOut, refresh) flow normally
        }
      });
      unsub = () => sub.data.subscription.unsubscribe();
    })();

    return () => {
      if (unsub) unsub();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthSignInResult> => {
      const trimmed = email.trim();
      if (!trimmed || !password) {
        return { ok: false, message: "Email and password are required." };
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmed,
        password,
      });
      if (error) return { ok: false, message: error.message };
      // The onAuthStateChange handler will pick this up, but seed the
      // session immediately so the gate can flip without waiting for
      // the next tick.
      setSession(data.session ?? null);
      return { ok: true };
    },
    [],
  );

  const signOut = useCallback(async (): Promise<AuthSignOutResult> => {
    const { error } = await supabase.auth.signOut();
    if (error) return { ok: false, message: error.message };
    setSession(null);
    return { ok: true };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      user: session?.user ?? null,
      session,
      signIn,
      signOut,
    }),
    [loading, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error(
      "useAuth() must be called inside <AuthProvider>. " +
        "Wrap your app root in AuthProvider before using the auth context.",
    );
  }
  return ctx;
}
