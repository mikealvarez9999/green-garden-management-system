// =============================================================================
// src/app/auth/index.ts
//
// Re-exports for the auth module so callers can do:
//
//   import { AuthProvider, AuthGate, useAuth } from "@/app/auth";
//
// without caring which file lives where.
// =============================================================================

export { AuthProvider, useAuth } from "./AuthContext";
export type {
  AuthContextValue,
  AuthSignInResult,
  AuthSignOutResult,
} from "./AuthContext";
export { AuthGate } from "./AuthGate";
export { useIdleLogout } from "./useIdleLogout";