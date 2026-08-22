import fs from "node:fs";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import Lexer from "docxtemplater/js/lexer.js";

const buf = fs.readFileSync("landscaping quotation template.docx");
const zip = new PizZip(buf);
const xml = zip.file("word/document.xml").asText();

// Use the lexer directly on the document XML
const lx = new Lexer(xml, {});
const tokens = lx.parse();

console.log("=== ALL TOKENS ===");
tokens.forEach((t, i) => {
  console.log(`${i}: ${JSON.stringify(t)}`);
});

// Now try compile
console.log("\n=== TRYING FULL COMPILE ===");
try {
  const zip2 = new PizZip(buf);
  const doc = new Docxtemplater(zip2, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => "",
  });
  doc.render({
    date: "2026-01-01",
    recipient: "Test Co",
    "address line 1": "Addr1",
    "address line 2": "Addr2",
    subject: "Subj",
    "item 1": "Plant 1",
    qty_1: "10",
    rate_1: "BDT 100",
    amount_1: "BDT 1000",
    "item 2": "Plant 2",
    qty_2: "5",
    rate_2: "BDT 200",
    amount_2: "BDT 1000",
    total: "BDT 2000",
    vat: "BDT 100",
    "total+vat": "BDT 2100",
    "amount in words": "two thousand one hundred",
    "point 1": "T1",
    "point 2": "T2",
    "point 3": "T3",
    "sign.jpg": "[sig]",
  });
  console.log("FULL COMPILE OK");
  const out = doc.getZip().generate({ type: "uint8array", compression: "DEFLATE" });
  console.log("output bytes:", out.length);
  fs.writeFileSync("test-landscape.docx", out);
  console.log("wrote test-landscape.docx");
} catch (e) {
  console.error("COMPILE FAILED:", e.message);
  if (e.properties?.errors) {
    console.error("first 3 errors:");
    e.properties.errors.slice(0, 3).forEach((er) => {
      console.error(JSON.stringify(er.properties || er));
    });
  }
}