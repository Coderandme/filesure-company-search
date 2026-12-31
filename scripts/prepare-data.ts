import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseCompanies } from './lib/parse-companies.js';

const companies = parseCompanies(
  await readFile(new URL('../companies.csv', import.meta.url), 'utf8'),
);
const output = new URL('../src/data/', import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL('companies.json', output), `${JSON.stringify(companies, null, 2)}\n`);
console.log(
  `Prepared ${companies.length} companies, ${new Set(companies.map((c) => c.state)).size} states, ${companies.filter((c) => c.oldName).length} former names.`,
);
