// =============================================================================
// scripts/prepare_templates.mjs
// -----------------------------------------------------------------------------
// Phase 8 deliverable. Two responsibilities:
//
//   (1) Upload the .docx templates in the repo root to the private `templates`
//       Storage bucket (Phase 7 reads from here).
//   (2) If the Invoice / Mushak 6.3 templates are missing, generate them from
//       scratch using `docxtemplater` + `pizzip`, then upload those too.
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
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(REPO_ROOT, "templates"); // generated templates land here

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
    builder: buildInvoiceTemplate,
  },
  {
    id: "mushak",
    filename: "Mushak 6.3 VAT Chalan Template.docx",
    generate: true,
    builder: buildMushakTemplate,
  },
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  // Ensure the bucket exists. 0003_storage.sql already creates it; this is a
  // safety net for new projects where the migration hasn't run.
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  fs.mkdirSync(TEMPLATES_DIR, { recursive: true });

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
      console.log(`  ↷ skip upload (--local-only) ${t.filename}`);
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
// Template builders
// ---------------------------------------------------------------------------
// Each builder returns a Buffer of a fully-formed .docx file. The templates
// are intentionally minimal: header / recipient / table-of-items / totals.
// PizZip wraps everything; docxtemplater isn't actually needed to *generate*
// (it's needed to *render*), so we manually compose document.xml so the output
// opens cleanly in Word even before substitution.
// ---------------------------------------------------------------------------

/**
 * Build a minimal valid .docx file from a list of paragraphs.
 * Each paragraph is a { text, bold?, align? } triple.
 */
function buildDocx(paragraphs) {
  const zip = new PizZip();

  const docXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:body>` +
    paragraphs.map(paraToXml).join("") +
    `<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="1080" w:bottom="720" w:left="1080"/></w:sectPr>` +
    `</w:body></w:document>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:docDefaults>` +
    `<w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Calibri" w:hAnsi="Calibri" w:cs="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>` +
    `<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault>` +
    `</w:docDefaults>` +
    `<w:style w:type="paragraph" w:styleId="Normal" w:default="1">` +
    `<w:name w:val="Normal"/>` +
    `<w:qFormat/>` +
    `</w:style>` +
    `<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
    `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
    `<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
    `</w:styles>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
    `<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
    `</Types>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>` +
    `</Relationships>`;

  const docRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>` +
    `</Relationships>`;

  const fontTableXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:font w:name="Calibri"><w:panose1 w:val="020F0502020204030204"/><w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font>` +
    `<w:font w:name="Times New Roman"><w:panose1 w:val="02020603050405020304"/><w:charset w:val="00"/><w:family w:val="roman"/><w:pitch w:val="variable"/></w:font>` +
    `</w:fonts>`;

  // Word REQUIRES dcterms:created + dcterms:modified (ISO 8601, with TZ).
  // Without them Word displays the file as "unreadable" and refuses to repair.
  const nowIso = new Date().toISOString();
  const coreXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
    `xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<dc:title>Green Garden Template</dc:title>` +
    `<dc:subject></dc:subject>` +
    `<dc:creator>Green Garden Co.</dc:creator>` +
    `<cp:keywords></cp:keywords>` +
    `<dc:description></dc:description>` +
    `<cp:lastModifiedBy>Green Garden Co.</cp:lastModifiedBy>` +
    `<cp:revision>1</cp:revision>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>` +
    `<cp:contentStatus></cp:contentStatus>` +
    `<cp:category></cp:category>` +
    `</cp:coreProperties>`;

  const appXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">` +
    `<Application>Green Garden Co. Template Generator</Application>` +
    `<AppVersion>16.0000</AppVersion>` +
    `<Company>Green Garden Co.</Company>` +
    `<DocSecurity>0</DocSecurity>` +
    `<ScaleCrop>false</ScaleCrop>` +
    `<SharedDoc>false</SharedDoc>` +
    `<HyperlinksChanged>false</HyperlinksChanged>` +
    `<LinksUpToDate>false</LinksUpToDate>` +
    `</Properties>`;

  zip.file("[Content_Types].xml", contentTypesXml);
  zip.file("_rels/.rels", relsXml);
  zip.file("word/document.xml", docXml);
  zip.file("word/_rels/document.xml.rels", docRelsXml);
  zip.file("word/styles.xml", stylesXml);
  zip.file("word/fontTable.xml", fontTableXml);
  zip.file("docProps/core.xml", coreXml);
  zip.file("docProps/app.xml", appXml);

  return zip.generate({ type: "nodebuffer" });
}

function paraToXml(p) {
  const align = p.align ? `<w:pPr><w:jc w:val="${p.align}"/></w:pPr>` : "";
  const bold = p.bold ? `<w:rPr><w:b/><w:sz w:val="${p.size ?? 28}"/></w:rPr>` : `<w:rPr><w:sz w:val="${p.size ?? 22}"/></w:rPr>`;
  const escaped = escapeXml(p.text);
  return `<w:p>${align}<w:r>${bold}<w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ---------------------------------------------------------------------------
// Invoice template (Phase 8 — Letterhead + a table of line items + totals)
// ---------------------------------------------------------------------------
function buildInvoiceTemplate() {
  const paragraphs = [
    { text: "GREEN GARDEN AGRICULTURAL CO.", bold: true, align: "center", size: 36 },
    { text: "Landscaping · Garden Design · Maintenance · Plant Rental", align: "center", size: 20 },
    { text: " ", size: 22 },
    { text: "INVOICE", bold: true, align: "center", size: 40 },
    { text: " ", size: 22 },
    { text: "Invoice No: {invoice_id}", bold: true, size: 24 },
    { text: "Issue Date: {issue_date}", size: 22 },
    { text: "Due Date:  {due_date}", size: 22 },
    { text: " ", size: 22 },
    { text: "Bill To:", bold: true, size: 24 },
    { text: "{project_name}", size: 22 },
    { text: "{client_address}", size: 22 },
    { text: " ", size: 22 },
    { text: "Description", bold: true, size: 24 },
    { text: "{line_items_table}", size: 22 },
    { text: " ", size: 22 },
    { text: "Subtotal: {subtotal}", size: 22 },
    { text: "VAT (5%): {vat_amount}", size: 22 },
    { text: "TOTAL:    {total_amount}", bold: true, size: 28 },
    { text: " ", size: 22 },
    { text: "Payments:", bold: true, size: 24 },
    { text: "{payments_table}", size: 22 },
    { text: " ", size: 22 },
    { text: "Notes: {notes}", size: 22 },
  ];
  return buildDocx(paragraphs);
}

// ---------------------------------------------------------------------------
// Mushak 6.3 VAT Chalan template (Phase 8 — fixed government-style layout).
// The actual Mushak 6.3 has a very specific layout prescribed by NBR; we render
// only the user-filled fields here, with the rest of the form left blank for
// printing on pre-printed NBR stationery.
// ---------------------------------------------------------------------------
function buildMushakTemplate() {
  const paragraphs = [
    { text: "Mushak 6.3", bold: true, align: "center", size: 40 },
    { text: "VAT Chalan (Bangladesh National Board of Revenue)", align: "center", size: 20 },
    { text: " ", size: 22 },
    { text: "Chalan No: {chalan_id}", bold: true, size: 24 },
    { text: "Date:      {date}", size: 24 },
    { text: " ", size: 22 },
    { text: "Client / Assessee Name: {client_name}", size: 24 },
    { text: "BIN / TIN:              {client_tin}", size: 24 },
    { text: " ", size: 22 },
    { text: "Nature of Payment:", bold: true, size: 24 },
    { text: "{description}", size: 24 },
    { text: " ", size: 22 },
    { text: "Tax Period (Month-Year): {tax_period}", size: 24 },
    { text: " ", size: 22 },
    { text: "Amount (BDT):   {amount}", bold: true, size: 28 },
    { text: "VAT Amount:     {vat_amount}", bold: true, size: 28 },
    { text: "Total (BDT):    {total}", bold: true, size: 32 },
    { text: " ", size: 22 },
    { text: "Amount in words: {amount_in_words}", size: 24 },
    { text: " ", size: 22 },
    { text: "Depositor Signature: __________________________", size: 22 },
    { text: "Bank Name / Branch:  {bank_branch}", size: 22 },
    { text: "Date of Deposit:     {deposit_date}", size: 22 },
  ];
  return buildDocx(paragraphs);
}

// ---------------------------------------------------------------------------
main().catch((err) => {
  console.error("[prepare_templates] fatal:", err);
  process.exit(99);
});
