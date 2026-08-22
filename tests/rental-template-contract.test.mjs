import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import PizZip from 'pizzip';

const root = process.cwd();

/**
 * Every docxtemplater tag present in a repo-root template:
 *   {{field}}        variable
 *   {#loop} {/loop}  section markers
 *   {%image}         image-module tag
 */
function docTags(filename) {
  const zip = new PizZip(fs.readFileSync(path.join(root, filename)));
  const xml = zip.file('word/document.xml').asText();
  const tags = new Set();
  for (const m of xml.matchAll(/\{\{[^{}]+\}\}|\{[#%^][^{}]+\}/g)) tags.add(m[0]);
  return [...tags].sort();
}

/** Top-level keys each builder returns (incl. nested item-map keys), parsed from templates.ts. */
function builderKeys(builderName) {
  const src = fs.readFileSync(path.join(root, 'src/app/lib/templates.ts'), 'utf8');
  const start = src.indexOf(`const ${builderName}`);
  assert.ok(start >= 0, `builder "${builderName}" not found in templates.ts`);
  const end = src.indexOf('\n};', start);
  assert.ok(end > start, 'could not find end of builder');
  const body = src.slice(start, end);
  const keys = new Set();
  for (const m of body.matchAll(/^\s+([a-zA-Z_][\w]*):/gm)) keys.add(m[1]);
  for (const m of body.matchAll(/"([^"]+)":/g)) keys.add(m[1]);
  return keys;
}

const varTagKey = (tag) => tag.replace(/^\{\{|\}\}$/g, '');

/** Every {{var}} (plain fields only — no loop/image markers) must be produced by its builder. */
function assertTemplateCoveredByBuilder(file, builderName) {
  const tags = docTags(file).filter((t) => /^\{\{[^#\/%]/.test(t));
  const keys = builderKeys(builderName);
  const missing = tags.filter((t) => !keys.has(varTagKey(t)));
  assert.deepEqual(missing, [], `${file}: tags missing from ${builderName} payload`);
}

// NOTE: arrays are sorted the way String.prototype.sort orders them
// ('#' < '%' < '/' < alphanumerics).
const EXPECTED_LANDSCAPING = [
  '{{#items}}',
  '{{%sign.jpg}}',
  '{{/items}}',
  '{{address_line_1}}',
  '{{address_line_2}}',
  '{{amount_in_words}}',
  '{{amount}}',
  '{{date}}',
  '{{description}}',
  '{{point_1}}',
  '{{point_2}}',
  '{{point_3}}',
  '{{quantity}}',
  '{{rate}}',
  '{{recipient}}',
  '{{subject}}',
  '{{total_with_vat}}',
  '{{total}}',
  '{{vat}}',
];

const EXPECTED_RENTAL = [
  '{{#items}}',
  '{{%sign.jpg}}',
  '{{/items}}',
  '{{address_line_1}}',
  '{{address_line_2}}',
  '{{date}}',
  '{{description}}',
  '{{rate}}',
  '{{recipient}}',
  '{{subject}}',
];

const EXPECTED_INVOICE = [
  '{{#items}}',
  '{{%sign.jpg}}',
  '{{/items}}',
  '{{address_line_1}}',
  '{{address_line_2}}',
  '{{amount_in_words}}',
  '{{amount}}',
  '{{date}}',
  '{{description}}',
  '{{quantity}}',
  '{{rate}}',
  '{{recipient}}',
  '{{subject}}',
  '{{total_amount}}',
];

test('landscaping template carries exactly the agreed tag set', () => {
  assert.deepEqual(docTags('landscaping quotation template.docx'), EXPECTED_LANDSCAPING);
});

test('rental template carries exactly the agreed tag set', () => {
  assert.deepEqual(docTags('plants rental quotation template.docx'), EXPECTED_RENTAL);
});

test('invoice template carries exactly the agreed tag set', () => {
  assert.deepEqual(docTags('Green Garden Invoice Template.docx'), EXPECTED_INVOICE);
});

test('mushak template exists and is tag-dense', () => {
  const tags = docTags('Mushak 6.3 VAT Chalan Template.docx').filter((t) => t.startsWith('{{'));
  assert.ok(tags.length >= 10, `expected ≥10 mushak tags, found ${tags.length}`);
});

test('every template var tag is covered by its payload builder', () => {
  assertTemplateCoveredByBuilder('landscaping quotation template.docx', 'landscapingBuilder');
  assertTemplateCoveredByBuilder('plants rental quotation template.docx', 'rentalBuilder');
  assertTemplateCoveredByBuilder('Green Garden Invoice Template.docx', 'invoiceBuilder');
});

test('prepare_templates only reads/uploads — it never generates templates', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/prepare_templates.mjs'), 'utf8');
  assert.doesNotMatch(src, /build[A-Z]\w*\s*\(|overlayLetterhead|lineItemsTable|escapeXml/);
  assert.match(src, /\.upload\(/);
});
