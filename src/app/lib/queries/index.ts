// =============================================================================
// src/app/lib/queries/index.ts
//
// Single import surface for the queries layer.  Components should prefer:
//
//   import { listInquiries, addSiteVisit } from "@/app/lib/queries";
//
// over the deeper paths so future reorganisations are invisible.
// =============================================================================

export * from "./inquiries";
export * from "./quotations";
export * from "./projects";
export * from "./inventory";
export * from "./suppliers";
export * from "./procurement";
export * from "./labour";
export * from "./invoices";
export * from "./mushak";

export {
  dec,
  isoDate,
  isoTimestamp,
  ok,
  fail,
  asError,
  supabase,
  type QueryResult,
} from "./_shared";