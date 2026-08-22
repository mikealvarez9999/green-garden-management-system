// =============================================================================
// scripts/prepare_templates.mjs
// -----------------------------------------------------------------------------
// Uploads the hand-maintained .docx templates in the repo root to the private
// `templates` Storage bucket.
//
// IMPORTANT — DO NOT REINTRODUCE TEMPLATE GENERATION HERE:
// These .docx files are authored and maintained in Microsoft Word. They carry
// the company's real fonts (Lucida Fax), table geometry, and letter styling.
// An earlier version of this script GENERATED templates from hand-built XML
// strings and OVERWROTE these files, destroying the original layouts (the
// authentic copies were recovered from git history at commit 2b8bd15~1).
// To change a template: edit the .docx in Word, then re-run this script.
//
// Run:
//   npm run templates:prepare          # read + upload all 5 templates
//   npm run templates:prepare -- --local-only   # validate locally, no upload
//
// Requires the same .env.local used by `seed_admin`:
//   VITE_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY  (used for Storage upload — bypasses RLS)
// =============================================================================

// Env vars loaded by `node --env-file=.env.local` (see package.json).
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const LOCAL_ONLY = process.argv.includes("--local-only");
if (!LOCAL_ONLY && (!SUPABASE_URL || !SERVICE_ROLE_KEY)) {
  console.error(
    "[prepare_templates] Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local",
  );
  process.exit(1);
}

const BUCKET = "templates";
const MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// ---------------------------------------------------------------------------
// Every template that must exist in the bucket. Each one is a real Word
// document kept in the repo root; the quotation/invoice files carry
// docxtemplater tags ({{field}}, {#items}…{/items}, {%sign.jpg}).
// ---------------------------------------------------------------------------
const TEMPLATES = [
  { id: "landscaping", filename: "landscaping quotation template.docx" },
  { id: "rental", filename: "plants rental quotation template.docx" },
  { id: "letterhead", filename: "Green Garden Letterhead Pad (blank).docx" },
  { id: "invoice", filename: "Green Garden Invoice Template.docx" },
  { id: "mushak", filename: "Mushak 6.3 VAT Chalan Template.docx" },
];

// ---------------------------------------------------------------------------
async function main() {
  const admin = LOCAL_ONLY
    ? null
    : createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });

  for (const t of TEMPLATES) {
    const localPath = path.join(REPO_ROOT, t.filename);
    if (!fs.existsSync(localPath)) {
      console.error(`  ! missing source file: ${localPath}`);
      process.exit(2);
    }
    const bytes = fs.readFileSync(localPath);
    console.log(`  · read ${t.filename} (${bytes.byteLength} bytes)`);

    if (LOCAL_ONLY) {
      console.log(`  → skip upload (--local-only) ${t.filename}`);
      continue;
    }

    const { error } = await admin.storage.from(BUCKET).upload(t.filename, bytes, {
      contentType: MIME,
      upsert: true,
    });
    if (error) {
      console.error(`  ! upload failed for ${t.filename}:`, error.message);
      process.exit(3);
    }
    console.log(`  ↑ uploaded ${t.filename} → ${BUCKET}/${t.filename}`);
  }

  console.log(
    `\nAll ${TEMPLATES.length} templates ready in Storage bucket "${BUCKET}".`,
  );
}

// ---------------------------------------------------------------------------
main().catch((err) => {
  console.error("[prepare_templates] fatal:", err);
  process.exit(99);
});
