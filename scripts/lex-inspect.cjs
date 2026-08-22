const fs = require("fs");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");

const templates = [
  "landscaping quotation template.docx",
  "plants rental quotation template.docx",
  "Green Garden Letterhead Pad (blank).docx",
];

for (const t of templates) {
  const buf = fs.readFileSync(t);
  try {
    const z = new PizZip(buf);
    const doc = new Docxtemplater(z, {
      paragraphLoop: true, linebreaks: true, nullGetter: () => "",
      delimiters: { start: "{{", end: "}}" },
    });
    doc.render({ date: "2026-05-15", recipient: "Acme Co.", subject: "Quote", "item 1": "Tree", qty_1: "10", rate_1: "500", amount_1: "5000", "item 2": "Shrub", qty_2: "5", rate_2: "200", amount_2: "1000", total: "6000", vat: "900", "total+vat": "6900", "amount in words": "six thousand nine hundred", "point 1": "p1", "point 2": "p2", "point 3": "p3", "sign.jpg": "" });
    console.log("OK:", t);
  } catch (e) {
    console.error("FAIL:", t, e.message);
  }
}
