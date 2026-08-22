// =============================================================================
// Document Export — client-side bridge to the `generate-docx` Edge Function
// -----------------------------------------------------------------------------
// Phase 9 wires every "Export" button to this helper. The flow:
//   1. We POST `{ templateId, data, filename? }` to the Edge Function.
//   2. The function authenticates the user via their session JWT, reads the
//      matching .docx template from the `templates` Storage bucket, runs
//      docxtemplater with the supplied placeholder payload, and returns the
//      rendered file base64-encoded inside a JSON envelope:
//          { "data": "<base64 .docx bytes>", "filename": "<name>.docx" }
//   3. We decode the base64, wrap the bytes in a Blob, create an object URL,
//      and trigger a browser download via a synthetic `<a>` click.
//   4. Errors at any stage are normalised into `{ ok: false, message }` so the
//      UI can show a single error banner instead of `try/catch` plumbing per
//      button.
//
// Why JSON + base64 instead of streaming raw `.docx` bytes back?
//   supabase-js (`functions-js`) auto-decodes responses by Content-Type:
//     application/json          → response.json()           (recognized)
//     application/octet-stream  → response.blob()            (recognized)
//     application/pdf           → response.blob()            (recognized)
//     anything else             → response.text()            ⚠ corrupts binary
//   The `.docx` MIME (`application/vnd.openxmlformats-officedocument.…`) is
//   not in the recognized list, so supabase-js would UTF-8 decode the raw
//   zip bytes and hand the client a corrupted string. Wrapping the bytes in
//   base64 + JSON side-steps the issue entirely and is decoded cleanly here.
// =============================================================================

import { supabase } from "./supabase";

export interface ExportRequest {
  /** Matches a key in `TEMPLATE_PATHS` inside the Edge Function. */
  templateId: string;
  /** Placeholder payload — whatever `templates.ts` `buildData()` returned. */
  data: Record<string, unknown>;
  /** Override the `defaultFilename` from the template registry. Optional. */
  filename?: string;
}

export type ExportResult =
  | { ok: true; filename: string }
  | { ok: false; message: string };

/**
 * Trigger a browser download of the filled DOCX. Returns `ok: false` if the
 * function call failed or the response body is empty.
 */
export async function exportDocument(req: ExportRequest): Promise<ExportResult> {
  try {
    const { data, error } = await supabase.functions.invoke<Envelope>("generate-docx", {
      body: {
        templateId: req.templateId,
        data: req.data,
        filename: req.filename,
      },
    });

    if (error) {
      // Edge Function errors come through here with a useful `message`.
      return { ok: false, message: error.message ?? "Document generation failed." };
    }

    if (!data) {
      return { ok: false, message: "Empty response from the document service." };
    }

    // The Edge Function returns `{ data: "<base64>", filename: "<name>" }`
    // because supabase-js auto-decodes responses by Content-Type and would
    // otherwise mangle the raw .docx bytes as UTF-8 text.
    const envelope = unwrapEnvelope(data);
    if (!envelope) {
      return { ok: false, message: "Unexpected response shape from document service." };
    }

    const bytes = decodeBase64(envelope.data);
    const filename = req.filename ?? envelope.filename ?? `${req.templateId}.docx`;

    triggerBrowserDownload(bytes, filename);
    return { ok: true, filename };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unexpected error during export.";
    return { ok: false, message };
  }
}

// -----------------------------------------------------------------------------
// Internals
// -----------------------------------------------------------------------------

/** Response envelope returned by the `generate-docx` Edge Function. */
interface Envelope {
  data: string; // base64-encoded .docx bytes
  filename: string;
}

/**
 * supabase-js delivers the function response as whatever object `response.json()`
 * produced. The function is required to return a top-level JSON object so this
 * is almost always `{ data, filename }` directly, but we tolerate:
 *   - an already-decoded `Uint8Array` (older Edge Function shape)
 *   - a string body (fallback for the misconfigured .docx MIME)
 */
function unwrapEnvelope(data: unknown): Envelope | null {
  if (!data || typeof data !== "object") return null;

  // Preferred shape: { data: "<base64>", filename: "<name>" }.
  const obj = data as Partial<Envelope>;
  if (typeof obj.data === "string" && obj.data.length > 0) {
    return {
      data: obj.data,
      filename: typeof obj.filename === "string" ? obj.filename : "document.docx",
    };
  }

  // Legacy / fallback: the response body was the raw base64 string itself.
  if (typeof (data as { toString?: () => string }).toString === "function") {
    const s = String(data);
    if (looksLikeBase64(s)) {
      return { data: s, filename: "document.docx" };
    }
  }

  return null;
}

/** Cheap pre-check: base64 chars + length multiple of 4. */
function looksLikeBase64(s: string): boolean {
  if (s.length === 0 || s.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(s);
}

/** Strict base64 → Uint8Array. Throws on invalid input. */
function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Synthesize a click on a temporary anchor to start a download. */
function triggerBrowserDownload(bytes: Uint8Array, filename: string): void {
  // BlobPart[] needs an ArrayBufferView-compatible input; copying into a fresh
  // ArrayBuffer view avoids the Blob constructor refusing a SharedArrayBuffer.
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer revoke a tick so Firefox has time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
