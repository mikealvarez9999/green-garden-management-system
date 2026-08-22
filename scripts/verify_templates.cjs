const fs = require('fs');
const PizZip = require('pizzip');
for (const f of [
  'landscaping quotation template.docx',
  'plants rental quotation template.docx',
  'Green Garden Invoice Template.docx',
  'Mushak 6.3 VAT Chalan Template.docx',
]) {
  const z = new PizZip(fs.readFileSync(f));
  const doc = z.file('word/document.xml').asText();
  console.log('=== ' + f + ' ===');
  const has = (re) => (doc.match(re) || []).length;
  console.log('  loops {#items}:       ', has(/\{\#items\}/g));
  console.log('  /items:               ', has(/\{\/items\}/g));
  console.log('  loops {#payments}:    ', has(/\{\#payments\}/g));
  console.log('  /payments:            ', has(/\{\/payments\}/g));
  console.log('  {%sign.jpg}:          ', has(/\{\%sign\.jpg\}/g));
  console.log('  {{point_3}}:          ', has(/\{\{point_3\}\}/g));
  const ph = new Set();
  let m; const re = /\{\{([a-zA-Z0-9_ .]+?)\}\}/g;
  while ((m = re.exec(doc)) !== null) ph.add(m[1]);
  console.log('  {{}} placeholders:    ' + [...ph].join(', '));
}