// =============================================================================
// scripts/prepare_templates.mjs
// -----------------------------------------------------------------------------
// Phase 8 deliverable. Two responsibilities:
//
//   (1) Upload the .docx templates in the repo root to the private `templates`
//       Storage bucket (Phase 7 reads from here).
//   (2) If the Invoice / Mushak 6.3 templates are missing, GENERATE THEM BY
//       OVERLAYING a fresh body onto the user's `Green Garden Letterhead Pad
//       (blank).docx` (the letterhead pad supplies the header / logo / page
//       setup; we just insert an `<w:body>` invoice or mushak payload before
//       the existing `<w:sectPr>`). This guarantees the letterhead appears on
//       every printed page (Issue 4 fix).
//
// Run:
//   npm run templates:prepare
//
// Requires the same .env.local used by `seed_admin`:
//   VITE_SUPABASE_URL
//   VITE_SUPABASE_ANON_KEY     (only used as a sanity check)
//   SUPABASE_SERVICE_ROLE_KEY  (used for Storage upload — bypasses RLS)
// =============================================================================

// Env vars loaded by `node --env-file=.env.local` (see package.json).
import { createClient } from "@supabase/supabase-js";
import PizZip from "pizzip";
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
// (1) Map of every template we need to have in the bucket.
// ---------------------------------------------------------------------------
const TEMPLATES = [
  {
    id: "landscaping",
    filename: "landscaping quotation template.docx",
    generate: false,
  },
  {
    id: "rental",
    filename: "plants rental quotation template.docx",
    generate: false,
  },
  {
    id: "letterhead",
    filename: "Green Garden Letterhead Pad (blank).docx",
    generate: false,
  },
  {
    id: "invoice",
    filename: "Green Garden Invoice Template.docx",
    generate: true,
    builder: buildInvoiceOnLetterhead,
  },
  {
    id: "mushak",
    filename: "Mushak 6.3 VAT Chalan Template.docx",
    generate: true,
    builder: buildMushakOnLetterhead,
  },
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  // In --local-only mode we don't need Supabase credentials at all — the
  // script just writes the generated .docx files into the repo root.
  const admin = LOCAL_ONLY
    ? null
    : createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });

  for (const t of TEMPLATES) {
    const localPath = path.join(REPO_ROOT, t.filename);
    let bytes;

    if (t.generate) {
      bytes = t.builder();
      fs.writeFileSync(localPath, bytes);
      console.log(`  + generated ${t.filename} (${bytes.byteLength} bytes)`);
    } else {
      if (!fs.existsSync(localPath)) {
        console.error(`  ! missing source file: ${localPath}`);
        process.exit(2);
      }
      bytes = fs.readFileSync(localPath);
      console.log(`  · read       ${t.filename} (${bytes.byteLength} bytes)`);
    }

    if (LOCAL_ONLY) {
      console.log(`  → skip upload (--local-only) ${t.filename}`);
      continue;
    }

    const { error } = await admin.storage
      .from(BUCKET)
      .upload(t.filename, bytes, {
        contentType: MIME,
        upsert: true,
      });
    if (error) {
      console.error(`  ! upload failed for ${t.filename}:`, error.message);
      process.exit(3);
    }
    console.log(`  ↑ uploaded   ${t.filename} → ${BUCKET}/${t.filename}`);
  }

  console.log(
    `\nAll ${TEMPLATES.length} templates ready in Storage bucket "${BUCKET}".`,
  );
}

// ---------------------------------------------------------------------------
// Helpers — XML
// ---------------------------------------------------------------------------

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** A single paragraph with optional bold and center alignment. */
function para({ text, bold = false, align = "left", size = 22 }) {
  const alignXml = align === "left" ? "" : `<w:pPr><w:jc w:val="${align}"/></w:pPr>`;
  const rPr = bold
    ? `<w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr>`
    : `<w:rPr><w:sz w:val="${size}"/></w:rPr>`;
  return `<w:p>${alignXml}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

/** Plain paragraph (just line breaks / spacing). */
function blank() {
  return `<w:p><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve"></w:t></w:r></w:p>`;
}

// ---------------------------------------------------------------------------
// Letterhead overlay — base plumbing shared by invoice + mushak
// ---------------------------------------------------------------------------

/**
 * Clone the user's blank letterhead pad and inject a fresh document body
 * between the existing `<w:body>` and `<w:sectPr>` tags, so the letterhead
 * header (logo etc.) prints on every page.
 *
 * @param bodyXml Document body content (no <w:document>/<w:body> wrapper).
 *                Must NOT include a trailing <w:sectPr>; we'll keep the
 *                one from the original letterhead.
 */
function overlayLetterhead(bodyXml) {
  const srcBytes = fs.readFileSync(
    path.join(REPO_ROOT, "Green Garden Letterhead Pad (blank).docx"),
  );
  const zip = new PizZip(srcBytes);
  const origDocXml = zip.file("word/document.xml").asText();

  // OOXML structure: <w:document><w:body>...<w:sectPr>...</w:sectPr></w:body></w:document>
  // The original letterhead has the sectPr as the LAST child of <w:body>.
  // We keep everything up to and including <w:body>, then drop in `bodyXml`,
  // then re-attach the original sectPr block (so header refs, page setup,
  // margins, header logo all survive), then close </w:body></w:document>.
  const bodyOpenIdx = origDocXml.indexOf("<w:body>");
  const sectStartIdx = origDocXml.indexOf("<w:sectPr", bodyOpenIdx);
  const sectEndIdx = origDocXml.indexOf("</w:sectPr>", sectStartIdx);
  const bodyCloseIdx = origDocXml.indexOf("</w:body>", sectEndIdx);

  if (
    bodyOpenIdx < 0 ||
    sectStartIdx < 0 ||
    sectEndIdx < 0 ||
    bodyCloseIdx < 0
  ) {
    throw new Error("[prepare_templates] malformed letterhead document.xml");
  }

  const sectPr = origDocXml.slice(sectStartIdx, sectEndIdx + "</w:sectPr>".length);
  const head = origDocXml.slice(0, bodyOpenIdx + "<w:body>".length);
  const tail = origDocXml.slice(bodyCloseIdx); // </w:body></w:document>

  const newDocXml = head + bodyXml + sectPr + tail;

  zip.file("word/document.xml", newDocXml);

  // Touch core/app properties so Word doesn't show "needs recovery".
  const nowIso = new Date().toISOString();
  const coreXml = zip.file("docProps/core.xml").asText();
  zip.file(
    "docProps/core.xml",
    coreXml
      .replace(
        /<dcterms:modified[^>]*>[^<]*<\/dcterms:modified>/,
        `<dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>`,
      )
      .replace(
        /<dcterms:created[^>]*>[^<]*<\/dcterms:created>/,
        `<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>`,
      ),
  );

  return zip.generate({ type: "nodebuffer" });
}

// ---------------------------------------------------------------------------
// Invoice — overlay on letterhead.
// Placeholders: {invoice_id}, {issue_date}, {due_date}, {project_name},
//               {client_address}, {line_items_table}, {subtotal},
//               {vat_amount}, {total_amount}, {payments_table}, {notes}
// ---------------------------------------------------------------------------
function buildInvoiceOnLetterhead() {
  const body =
    blank() +
    para({ text: "INVOICE", bold: true, align: "center", size: 40 }) +
    blank() +
    para({ text: "Invoice No: {invoice_id}", bold: true, size: 24 }) +
    para({ text: "Issue Date: {issue_date}", size: 22 }) +
    para({ text: "Due Date:  {due_date}", size: 22 }) +
    blank() +
    para({ text: "Bill To:", bold: true, size: 24 }) +
    para({ text: "{project_name}", size: 22 }) +
    para({ text: "{client_address}", size: 22 }) +
    blank() +
    para({ text: "Description", bold: true, size: 24 }) +
    para({ text: "{line_items_table}", size: 22 }) +
    blank() +
    para({ text: "Subtotal: {subtotal}", size: 22 }) +
    para({ text: "VAT (5%): {vat_amount}", size: 22 }) +
    para({ text: "TOTAL:    {total_amount}", bold: true, size: 28 }) +
    blank() +
    para({ text: "Payments:", bold: true, size: 24 }) +
    para({ text: "{payments_table}", size: 22 }) +
    blank() +
    para({ text: "Notes: {notes}", size: 22 }) +
    blank();
  return overlayLetterhead(body);
}

// ---------------------------------------------------------------------------
// Mushak 6.3 — overlay on letterhead.
// Placeholders: {chalan_id}, {date}, {client_name}, {client_tin},
//               {description}, {tax_period}, {amount}, {vat_amount}, {total},
//               {amount_in_words}, {bank_branch}, {deposit_date}
// ---------------------------------------------------------------------------
function buildMushakOnLetterhead() {
  const body =
    blank() +
    para({ text: "Mushak 6.3", bold: true, align: "center", size: 40 }) +
    para({
      text: "VAT Chalan (Bangladesh National Board of Revenue)",
      align: "center",
      size: 20,
    }) +
    blank() +
    para({ text: "Chalan No: {chalan_id}", bold: true, size: 24 }) +
    para({ text: "Date:      {date}", size: 24 }) +
    blank() +
    para({ text: "Client / Assessee Name: {client_name}", size: 24 }) +
    para({ text: "BIN / TIN:              {client_tin}", size: 24 }) +
    blank() +
    para({ text: "Nature of Payment:", bold: true, size: 24 }) +
    para({ text: "{description}", size: 24 }) +
    blank() +
    para({ text: "Tax Period (Month-Year): {tax_period}", size: 24 }) +
    blank() +
    para({ text: "Amount (BDT):   {amount}", bold: true, size: 28 }) +
    para({ text: "VAT Amount:     {vat_amount}", bold: true, size: 28 }) +
    para({ text: "Total (BDT):    {total}", bold: true, size: 32 }) +
    blank() +
    para({ text: "Amount in words: {amount_in_words}", size: 24 }) +
    blank() +
    para({
      text: "Depositor Signature: __________________________",
      size: 22,
    }) +
    para({ text: "Bank Name / Branch:  {bank_branch}", size: 22 }) +
    para({ text: "Date of Deposit:     {deposit_date}", size: 22 });
  return overlayLetterhead(body);
}

// ---------------------------------------------------------------------------
main().catch((err) => {
  console.error("[prepare_templates] fatal:", err);
  process.exit(99);
});
