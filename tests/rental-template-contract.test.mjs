import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const templateSource = fs.readFileSync(path.join(root, 'src/app/lib/templates.ts'), 'utf8');
const prepareSource = fs.readFileSync(path.join(root, 'scripts/prepare_templates.mjs'), 'utf8');

test('rental quotation builder emits item rows and note/service/terms content for the sample contract', () => {
  assert.match(templateSource, /const rentalBuilder: DataBuilder<Quotation> = \(q, ctx\) => \{[\s\S]*itemsPayload/);
  assert.match(templateSource, /note:.*service_1:.*service_2:.*service_3:.*term_1:.*term_2:.*term_3:/s);
  assert.match(prepareSource, /buildRentalOnLetterhead\(\) \{[\s\S]*lineItemsTable\(\{[\s\S]*\{\{note\}\}[\s\S]*Services we’ll provide:|buildRentalOnLetterhead\(\) \{[\s\S]*Services we’ll provide:[\s\S]*Terms and Conditions:/s);
  assert.match(prepareSource, /Thanking you,|Raisul Islam|Green Garden Agricultural Co\./);
});
