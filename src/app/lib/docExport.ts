// =============================================================================
// Document Export — client-side bridge to the `generate-docx` Edge Function
// -----------------------------------------------------------------------------
// Phase 9 wires every "Export" button to this helper. It:
//   1. Calls `supabase.functions.invoke("generate-docx", { body })`.
//   2. The Edge Function authenticates the user via their session JWT, reads
//      the matching .docx template from the `templates` Storage bucket, runs
//      docxtemplater with the supplied placeholder payload, and returns the
//      filled file bytes (`Content-Type: application/vnd.openxmlformats-…`).
//   3. We wrap those bytes in a Blob, create an object URL, and trigger a
//      browser download via a synthetic `<a>` click.
//   4. Errors at any stage are normalised into `{ ok: false, message }` so the
//      UI can show a single error banner instead of `try/catch` plumbing per
//      button.
//
// Why a single helper?
//   - Keeps `supabase.functions.invoke` configuration (responseType, headers)
//     in one place.
//   - Centralises filename resolution (template defaultFilename vs caller
//     override) so the UI doesn't need to know template ids.
//   - Makes adding analytics, retries, or telemetry trivial later.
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
    const { data, error } = await supabase.functions.invoke<ArrayBuffer>("generate-docx", {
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

    // supabase-js may return the body as ArrayBuffer (binary) or, in some
    // versions, as a base64 string. Normalise to a Uint8Array first.
    const bytes = toBytes(data);
    const filename = req.filename ?? `${req.templateId}.docx`;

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

/** Coerce various shapes supabase-js might return into a Uint8Array. */
function toBytes(data: ArrayBuffer | Uint8Array | string): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (typeof ArrayBuffer !== "undefined" && data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (typeof data === "string") {
    // Could be plain text; try base64 first, fall back to UTF-8.
    try {
      const bin = atob(data);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch {
      return new TextEncoder().encode(data);
    }
  }
  // Last resort: empty file.
  return new Uint8Array(0);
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
