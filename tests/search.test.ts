import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCompanies } from '../scripts/lib/parse-companies.js';
import { createSearchEngine } from '../src/core/search.js';

const companies = parseCompanies(
  readFileSync(new URL('../companies.csv', import.meta.url), 'utf8'),
);
const engine = createSearchEngine(companies);
const number = 'U63241UP2023PTC100000';
const formerNumber = 'U91543WB1991PTC100411';
const exactName = 'Chandika Textiles Private Limited';
const exactIds = companies
  .filter((c) => c.name === exactName)
  .map((c) => c.companyNumber)
  .sort();
const ids = (query: string) => engine.search({ query }).results.map((r) => r.company.companyNumber);

for (const query of [
  'Chandika Textiles P',
  'Chandika Textiles Pr',
  'Chandika Textiles Pri',
  'Chandika Textiles Priv',
  'Chandika Textiles Priva',
  'Chandika Textiles Pv',
  'Chandika Textiles Pvt L',
  'Chandika Textiles Pvt Lt',
  'Chandika Textiles Private Lim',
]) {
  test(`keeps results while a legal suffix is being typed: ${query}`, () => {
    assert.deepEqual(ids(query), ids('Chandika Textiles'));
    assert.equal(engine.search({ query }).query, query);
  });
}

test('ordinary name prefixes win before a possible legal-word fallback', () => {
  const packaging = { ...companies[0], name: 'Acme Packaging Private Limited' };
  const foods = { ...companies[1], name: 'Acme Foods Private Limited' };
  const custom = createSearchEngine([packaging, foods]);
  assert.deepEqual(
    custom.search({ query: 'Acme P' }).results.map((r) => r.company.companyNumber),
    [packaging.companyNumber],
  );
  assert.equal(custom.search({ query: 'Acme Priv' }).total, 2);
});

test('legal-prefix fallback retains filters, pagination and the original query', () => {
  const query = 'Chandika Textiles Priv';
  const options = { state: 'Karnataka', status: 'Active', limit: 1 };
  assert.deepEqual(
    engine.search({ ...options, query }).results,
    engine.search({ ...options, query: 'Chandika Textiles' }).results,
  );
  const offset = engine.search({ query, offset: 1, limit: 1 });
  assert.deepEqual(
    offset.results,
    engine.search({ query: 'Chandika Textiles', offset: 1, limit: 1 }).results,
  );
  assert.equal(offset.query, query);
  assert.equal(engine.search({ query, state: 'Karnataka', status: 'Strike Off' }).total, 0);
});

test('legal-prefix fallback requires real name content and does not rescue unrelated input', () => {
  for (const query of [
    'Priv',
    'Pvt Lim',
    'Private Lim',
    'The Priv',
    'zzzzqqqqxxxx Priv',
    'Chandika zzzzqqqqxxxx Priv',
    'Chandika Priv Textiles',
  ]) {
    assert.equal(engine.search({ query }).total, 0, query);
  }
});

test('all 600 companies remain discoverable while their registered legal endings are typed', () => {
  const checks = new Map<string, Set<string>>();
  for (const company of companies) {
    for (const word of company.name.matchAll(/\b(?:Private|Limited|Public|LLP)\b/gi)) {
      for (let length = 1; length <= word[0].length; length++) {
        const query = company.name.slice(0, word.index) + word[0].slice(0, length);
        if (!checks.has(query)) checks.set(query, new Set());
        checks.get(query)!.add(company.companyNumber);
      }
    }
  }
  for (const [query, expected] of checks) {
    const found = new Set(
      engine.search({ query, limit: 1000 }).results.map((r) => r.company.companyNumber),
    );
    for (const number of expected) assert.ok(found.has(number), `${query} must retain ${number}`);
  }
});

for (const query of ['Chandika Textiles Privat Limted', 'Chandika Textiles Privte Limitd']) {
  test(`normalizes legal-word typos: ${query}`, () => assert.deepEqual(ids(query), ids(exactName)));
}

for (const query of [
  'M/s Chandika Textiles',
  'The Chandika Textiles',
  'Chandika Textiles & Co',
  'Chandika Textiles Company',
  'Chandika Textiles P. Ltd.',
  'M/s The Chandika Textiles & Co Company P. Ltd.',
]) {
  test(`ignores extra words while retaining the real name: ${query}`, () => {
    assert.ok(exactIds.every((id) => ids(query).slice(0, 5).includes(id)));
  });
}

test('swapped letters in a short name word find Aarohan Agro', () => {
  const expected = companies
    .filter((c) => c.name.startsWith('Aarohan Agro '))
    .map((c) => c.companyNumber);
  assert.ok(expected.length > 0);
  const found = ids('Aarohan Argo').slice(0, expected.length);
  assert.deepEqual([...found].sort(), expected.sort());
});

test('two missing letters in a long word find Chandika', () => {
  const singleWord = engine.search({ query: 'Chndka' });
  assert.ok(singleWord.total > 0);
  assert.ok(singleWord.results.every((result) => result.company.name.includes('Chandika')));
  assert.ok(exactIds.every((id) => ids('Chndka Textiles').slice(0, 5).includes(id)));
});

test('missing spaces find the same companies as separated name words', () => {
  assert.ok(exactIds.every((id) => ids('Chandikatextiles').slice(0, 5).includes(id)));
  assert.ok(ids('Everlinefoods').includes(formerNumber));
});

for (const query of [
  'U63241 UP2023 PTC100000',
  'U63241-UP2023-PTC100000',
  'CIN: U63241-UP2023-PTC100000',
  'cin U63241UP2023PTC100000',
  'CINU63241UP2023PTC100000',
]) {
  test(`normalizes company number formatting: ${query}`, () => {
    const first = engine.search({ query }).results[0];
    assert.equal(first.company.companyNumber, number);
    assert.equal(first.kind, 'exact');
    assert.equal(first.field, 'companyNumber');
  });
}

for (const query of ['100000', 'PTC100000', 'CIN: PTC-100000']) {
  test(`matches a literal company-number ending: ${query}`, () => {
    const matches = engine.search({ query }).results;
    assert.ok(matches.some((r) => r.company.companyNumber === number));
    assert.ok(matches.every((r) => r.field === 'companyNumber' && r.kind === 'partial'));
    assert.equal(engine.search({ query, status: 'Active' }).total, 0);
  });
}

test('expanded matching still rejects unrelated, filler-only and short two-edit queries', () => {
  for (const query of [
    'zzzzqqqqxxxx',
    'M/s The zzzzqqqqxxxx Company Privat Limted',
    'Aarohan Zzro',
    'Chandika zzzzqqqqxxxx',
    '999999',
    'PTC999999',
  ]) {
    assert.equal(engine.search({ query }).total, 0, query);
  }
  for (const query of [
    'M/s',
    'The',
    '& Co',
    'Company',
    'P. Ltd.',
    'M/s The & Co Company P. Ltd.',
  ]) {
    assert.equal(engine.search({ query }).state, 'invalid', query);
  }
});

test('empty and whitespace queries browse all records in stable name/number order', () => {
  const response = engine.search({ limit: 1000 });
  assert.equal(response.state, 'browse');
  assert.equal(response.total, 600);
  assert.equal(engine.search({ query: '   ' }).total, 600);
  const keys = response.results.map((r) => `${r.company.name}|${r.company.companyNumber}`);
  assert.deepEqual(keys, [...keys].sort());
});

test('exact identifiers lead and are case insensitive', () => {
  for (const query of [number, ` ${number.toLowerCase()} `]) {
    const first = engine.search({ query }).results[0];
    assert.equal(first.company.companyNumber, number);
    assert.equal(first.kind, 'exact');
    assert.equal(first.field, 'companyNumber');
  }
});

test('all duplicate exact names rank first, without merging records', () => {
  const matches = engine.search({ query: exactName }).results;
  assert.deepEqual(
    matches
      .slice(0, 3)
      .map((r) => r.company.companyNumber)
      .sort(),
    exactIds,
  );
  assert.ok(matches.slice(0, 3).every((r) => r.kind === 'exact'));
  assert.equal(new Set(matches.map((r) => r.company.companyNumber)).size, matches.length);
});

test('case, whitespace and legal abbreviations preserve matching and original display', () => {
  assert.deepEqual(ids('  cHaNdIkA   TeXtIlEs  '), ids('Chandika Textiles'));
  assert.deepEqual(ids('Chandika Textiles Pvt. Ltd.'), ids(exactName));
  assert.equal(
    engine.search({ query: 'Chandika Textiles Pvt Ltd' }).results[0].company.name,
    exactName,
  );
});

for (const query of [
  'Chandika Textiles',
  'Textiles Chandika',
  'Chandka Textiles',
  'Chandika Textiels',
]) {
  test(`finds the leading relevant companies for ${query}`, () => {
    const leading = ids(query).slice(0, 5);
    assert.ok(exactIds.every((id) => leading.includes(id)));
  });
}

for (const query of ['Everline Foods Pvt Ltd', 'Everlne Foods']) {
  test(`explains former-name match for ${query}`, () => {
    const response = engine.search({ query });
    const match = response.results.find((r) => r.company.companyNumber === formerNumber);
    assert.ok(match);
    assert.equal(match.field, 'oldName');
    assert.equal(match.company.name, 'Quillon Agro India Private Limited');
    assert.equal(match.matchedValue, 'Everline Foods Pvt Ltd');
    assert.match(match.explanation, /Formerly Everline Foods/);
  });
}

test('number prefixes match literally and near-full typos are labelled possible matches', () => {
  assert.ok(ids('U63241UP2023').includes(number));
  for (const query of [
    'U63241UP2023PTC10000X',
    'U63241UP2023PTC10000',
    'U63241UP2023PTC100000X',
    'V63241UP2023PTC100000',
    '63241UP2023PTC100000',
    'U63241UP2023PTC100000'.replace('63241', '62341'),
  ]) {
    const match = engine.search({ query }).results.find((r) => r.company.companyNumber === number);
    assert.ok(match, query);
    // A shortened literal prefix is a partial match, not a fuzzy match.
    if (query === 'U63241UP2023PTC10000') assert.equal(match.kind, 'partial');
    else {
      assert.equal(match.kind, 'fuzzy');
      assert.match(match.explanation, /Possible company number/);
    }
  }
  assert.equal(engine.search({ query: 'U63241UP2023PTC999999' }).total, 0);
});

test('state and status combine strictly, including for exact identifiers', () => {
  const response = engine.search({ query: exactName, state: 'Karnataka', status: 'Active' });
  assert.equal(response.results[0].company.companyNumber, 'U48131KA2018PTC181652');
  assert.ok(
    response.results.every((r) => r.company.state === 'Karnataka' && r.company.status === 'Active'),
  );
  assert.equal(
    engine.search({ query: exactName, state: 'Karnataka', status: 'Strike Off' }).total,
    0,
  );
  assert.equal(engine.search({ query: number, status: 'Active' }).total, 0);
  assert.equal(engine.search({ state: 'Delhi' }).total, 70);
  assert.equal(engine.search({ status: 'Active' }).total, 339);
  assert.equal(engine.search({ state: 'Nonexistent' }).total, 0);
});

test('unrelated and misleading shared-suffix input returns no results', () => {
  for (const query of [
    'zzzzqqqqxxxx',
    'zzzzqqqqxxxx Private Limited',
    'Chandika zzzzqqqqxxxx',
    '<script>alert(1)</script>',
  ]) {
    assert.equal(engine.search({ query }).total, 0, query);
  }
  const response = engine.search({ query: 'zzzzqqqqxxxx', state: 'Delhi' });
  assert.equal(response.state, 'no-results');
  assert.match(response.message, /clearing your filters/);
});

test('short, punctuation-only, legal-only and overlong queries have explicit input states', () => {
  for (const query of ['c', '?!', 'Pvt Ltd', 'Private Limited', 'x'.repeat(201)]) {
    assert.equal(engine.search({ query }).state, 'invalid', query);
  }
  assert.notEqual(engine.search({ query: 'x'.repeat(200) }).state, 'invalid');
  assert.ok(ids('Ch').length);
  assert.ok(engine.search({ query: 'Ch' }).results.every((r) => r.kind !== 'fuzzy'));
  assert.ok(
    engine.search({ query: 'U6' }).results.every((r) => r.company.companyNumber.startsWith('U6')),
  );
});

test('pagination preserves totals and stable ordering across repeated calls', () => {
  const all = engine.search({ query: 'Chandika', limit: 1000 });
  const first = engine.search({ query: 'Chandika', limit: 5 });
  const next = engine.search({ query: 'Chandika', offset: 5, limit: 5 });
  assert.equal(first.total, all.total);
  assert.deepEqual([...first.results, ...next.results], all.results.slice(0, 10));
  assert.deepEqual(first, engine.search({ query: 'Chandika', limit: 5 }));
  assert.equal(engine.search({ offset: 1000 }).results.length, 0);
  assert.throws(() => engine.search({ limit: 0 }), RangeError);
  assert.throws(() => engine.search({ offset: -1 }), RangeError);
});

test('engine reuses immutable copies and rejects duplicate record identifiers', () => {
  const source = [{ ...companies[0] }];
  const isolated = createSearchEngine(source);
  source[0].name = 'Changed after initialization';
  assert.equal(isolated.search().results[0].company.name, exactName);
  assert.throws(() => createSearchEngine([companies[0], companies[0]]), /Duplicate company number/);
  assert.equal(engine.states.length, 10);
  assert.equal(engine.statuses.length, 4);
});

test('exact former names rank above partial current names; current-name exact matches win ties', () => {
  const a = { ...companies[0], name: 'Acme Textiles', oldName: null };
  const b = { ...companies[1], name: 'Other Company', oldName: 'Acme Textiles' };
  const c = { ...companies[2], name: 'Acme Textiles India', oldName: null };
  const custom = createSearchEngine([c, b, a]);
  assert.deepEqual(
    custom.search({ query: 'Acme Textiles' }).results.map((r) => r.company.companyNumber),
    [a.companyNumber, b.companyNumber, c.companyNumber],
  );
});
