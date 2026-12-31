import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { parseCompanies } from './lib/parse-companies.js';
import { createSearchEngine } from '../src/core/search.js';

const companies = parseCompanies(
  await readFile(new URL('../companies.csv', import.meta.url), 'utf8'),
);
const start = performance.now();
const engine = createSearchEngine(companies);
const initializationMs = performance.now() - start;
const queries = [
  '',
  'Chandika Textiles',
  'Chandka Textiles',
  'Chandika Textiels',
  'Everlne Foods',
  'U63241UP2023PTC10000X',
  'zzzzqqqqxxxx',
];
for (let i = 0; i < 30; i++) for (const query of queries) engine.search({ query });
const timings: number[] = [];
for (let i = 0; i < 100; i++)
  for (const query of queries) {
    const started = performance.now();
    engine.search({ query });
    timings.push(performance.now() - started);
  }
timings.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      runtime: process.version,
      companies: engine.count,
      initializationMs,
      queries: timings.length,
      medianMs: timings[Math.floor(timings.length * 0.5)],
      p95Ms: timings[Math.floor(timings.length * 0.95)],
      maxMs: timings.at(-1),
      note: 'Local Node benchmark; browser and mobile performance still need verification.',
    },
    null,
    2,
  ),
);
