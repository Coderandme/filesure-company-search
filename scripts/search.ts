import { readFile } from 'node:fs/promises';
import { parseCompanies } from './lib/parse-companies.js';
import { createSearchEngine } from '../src/core/search.js';

const engine = createSearchEngine(
  parseCompanies(await readFile(new URL('../companies.csv', import.meta.url), 'utf8')),
);
const [query = '', state, status] = process.argv.slice(2);
const response = engine.search({ query, state, status, limit: 10 });
console.log(response.message);
console.table(
  response.results.map(({ company, kind, explanation }) => ({
    number: company.companyNumber,
    name: company.name,
    state: company.state,
    status: company.status,
    kind,
    explanation,
  })),
);
