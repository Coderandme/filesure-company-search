import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCompanies } from '../scripts/lib/parse-companies.js';

const csv = readFileSync(new URL('../companies.csv', import.meta.url), 'utf8');
const header = csv.split(/\r?\n/)[0];
const row =
  'U63241UP2023PTC100000,Chandika Textiles Private Limited,,Uttar Pradesh,2023-07-22,Strike Off,14200000';
const fixture = (value = row) => `${header}\n${value}\n`;

test('prepares all 600 supplied companies without merging duplicate names', () => {
  const companies = parseCompanies(csv);
  assert.equal(companies.length, 600);
  assert.equal(new Set(companies.map((c) => c.companyNumber)).size, 600);
  assert.equal(companies.filter((c) => c.oldName).length, 90);
  assert.equal(new Set(companies.map((c) => c.state)).size, 10);
  assert.equal(companies[0].paidUpCapitalInr, 14200000);
  assert.equal(companies[0].oldName, null);
  assert.equal(companies[0].incorporated, '2023-07-22');
});

test('handles BOM, quoted commas, and embedded newlines without corrupting names', () => {
  const companies = parseCompanies(
    `\uFEFF${fixture(row.replace('Chandika Textiles Private Limited', '"Chandika, Textiles\nPrivate Limited"'))}`,
  );
  assert.equal(companies[0].name, 'Chandika, Textiles\nPrivate Limited');
});

test('rejects empty data, wrong headers, and malformed row widths', () => {
  assert.throws(() => parseCompanies(`${header}\n`), /at least one/);
  assert.throws(() => parseCompanies('name,state\nExample,Delhi'), /headers/);
  assert.throws(() => parseCompanies(fixture(`${row},extra`)));
});

test('rejects duplicate identifiers with a useful record diagnostic', () => {
  assert.throws(
    () => parseCompanies(fixture(`${row}\n${row}`)),
    /record 2: duplicate company_number/,
  );
});

for (const [label, changed, pattern] of [
  ['missing name', row.replace('Chandika Textiles Private Limited', ''), /missing name/],
  ['invalid number', row.replace('U63241UP2023PTC100000', 'bad'), /invalid company_number/],
  ['invalid date', row.replace('2023-07-22', '2023-02-30'), /invalid incorporated/],
  ['unknown status', row.replace('Strike Off', 'Unknown'), /unknown status/],
  ['negative capital', row.replace('14200000', '-1'), /non-negative safe integer/],
  ['fractional capital', row.replace('14200000', '1.5'), /non-negative safe integer/],
  ['unsafe capital', row.replace('14200000', '9007199254740992'), /non-negative safe integer/],
] as const)
  test(`rejects ${label}`, () => assert.throws(() => parseCompanies(fixture(changed)), pattern));
