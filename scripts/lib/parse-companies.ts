import { parse } from 'csv-parse/sync';
import { STATUSES, type Company, type CompanyStatus } from '../../src/core/company.js';

const HEADERS = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
];

export function parseCompanies(csv: string): Company[] {
  const rows: Record<string, string>[] = parse(csv, {
    bom: true,
    skip_empty_lines: true,
    columns: (headers: string[]) => {
      if (
        headers.length !== HEADERS.length ||
        HEADERS.some((header) => !headers.includes(header))
      ) {
        throw new Error(`CSV headers must contain exactly: ${HEADERS.join(', ')}`);
      }
      return headers;
    },
  });
  if (!rows.length) throw new Error('Company CSV must contain at least one record.');
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const fail = (message: string): never => {
      throw new Error(`CSV record ${index + 1}: ${message}`);
    };
    for (const key of HEADERS.filter((key) => key !== 'old_name')) {
      if (!row[key]?.trim()) fail(`missing ${key}`);
    }
    const number = row.company_number;
    if (!/^[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(number))
      fail(`invalid company_number: ${number}`);
    if (seen.has(number)) fail(`duplicate company_number: ${number}`);
    seen.add(number);
    if (!(STATUSES as readonly string[]).includes(row.status))
      fail(`unknown status: ${row.status}`);
    const date = row.incorporated;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      fail(`invalid incorporated date: ${date}`);
    }
    if (
      !/^\d+$/.test(row.paid_up_capital_inr) ||
      !Number.isSafeInteger(Number(row.paid_up_capital_inr))
    ) {
      fail(`paid_up_capital_inr must be a non-negative safe integer`);
    }
    return {
      companyNumber: number,
      name: row.name,
      oldName: row.old_name.trim() ? row.old_name : null,
      state: row.state,
      incorporated: date,
      status: row.status as CompanyStatus,
      paidUpCapitalInr: Number(row.paid_up_capital_inr),
    };
  });
}
