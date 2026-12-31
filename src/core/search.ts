import Fuse from 'fuse.js';
import type { Company } from './company.js';
import { distinctiveTokens, normalizeName, normalizeCompanyNumber } from './normalize.js';
import { oneEditAway, withinTwoEdits } from './edit-distance.js';

export const MAX_QUERY_LENGTH = 200;
export interface SearchOptions {
  query?: string;
  state?: string;
  status?: string;
  offset?: number;
  limit?: number;
}
export type MatchKind = 'exact' | 'partial' | 'fuzzy' | 'browse';
export interface SearchMatch {
  company: Company;
  field: 'companyNumber' | 'name' | 'oldName' | null;
  kind: MatchKind;
  matchedValue: string | null;
  explanation: string;
}
export interface SearchResponse {
  query: string;
  state: 'browse' | 'results' | 'no-results' | 'invalid';
  message: string;
  total: number;
  results: SearchMatch[];
}
interface NameEntry {
  company: Company;
  field: 'name' | 'oldName';
  value: string;
  normalized: string;
  tokens: string[];
  compact: string;
}
interface Ranked {
  match: SearchMatch;
  tier: number;
  score: number;
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const companyOrder = (a: Company, b: Company) =>
  compare(a.name, b.name) || compare(a.companyNumber, b.companyNumber);
const LEGAL_COMPLETIONS = ['private', 'pvt', 'limited', 'ltd', 'public', 'llp'];
const isLegalPrefix = (token: string) => LEGAL_COMPLETIONS.some((word) => word.startsWith(token));

/** Create once per dataset. No filesystem access, requests, timers, or UI dependencies. */
export function createSearchEngine(input: readonly Company[]) {
  const seen = new Set<string>();
  const companies = input
    .map((company) => {
      if (seen.has(company.companyNumber))
        throw new Error(`Duplicate company number: ${company.companyNumber}`);
      seen.add(company.companyNumber);
      return Object.freeze({ ...company });
    })
    .sort(companyOrder);
  const names: NameEntry[] = companies.flatMap((company) => {
    const entries: NameEntry[] = [];
    for (const field of ['name', 'oldName'] as const) {
      const value = company[field];
      if (!value) continue;
      const normalized = normalizeName(value);
      const tokens = distinctiveTokens(normalized);
      entries.push({ company, field, value, normalized, tokens, compact: tokens.join('') });
    }
    return entries;
  });
  const vocabulary = [...new Set(names.flatMap((entry) => entry.tokens))];
  // Fuse indexes the distinctive vocabulary once. Each query token is checked
  // separately so word order and common legal suffixes cannot dominate a match.
  const fuse = new Fuse(vocabulary, {
    includeScore: true,
    threshold: 0.26,
    ignoreLocation: true,
    ignoreFieldNorm: true,
  });
  const states = Object.freeze([...new Set(companies.map((c) => c.state))].sort());
  const statuses = Object.freeze([...new Set(companies.map((c) => c.status))].sort());

  function search(options: SearchOptions = {}): SearchResponse {
    const { query = '', state, status, offset = 0, limit = 20 } = options;
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1) {
      throw new RangeError('offset must be a non-negative integer and limit a positive integer.');
    }
    const invalid = (message: string): SearchResponse => ({
      query,
      state: 'invalid',
      message,
      total: 0,
      results: [],
    });
    if (query.length > MAX_QUERY_LENGTH)
      return invalid(`Use ${MAX_QUERY_LENGTH} characters or fewer.`);
    const normalized = normalizeName(query);
    const tokens = distinctiveTokens(normalized);
    const browse = !query.trim();
    if (!browse && !normalized) return invalid('Enter a company name or company number.');
    if (!browse && normalized.length < 2) return invalid('Enter at least two characters.');
    if (!browse && !tokens.length)
      return invalid('Enter a distinctive part of the company name or its number.');
    const eligible = (company: Company) =>
      (!state || company.state === state) && (!status || company.status === status);
    const best = new Map<string, Ranked>();
    function add(
      company: Company,
      field: SearchMatch['field'],
      kind: MatchKind,
      tier: number,
      score: number,
    ) {
      if (!eligible(company)) return;
      const matchedValue = field ? company[field] : null;
      const explanation =
        field === 'oldName'
          ? `Formerly ${matchedValue}`
          : field === 'companyNumber' && kind === 'fuzzy'
            ? `Possible company number match: ${matchedValue}`
            : kind === 'fuzzy'
              ? 'Similar company name'
              : field === 'companyNumber'
                ? 'Company number match'
                : kind === 'browse'
                  ? ''
                  : 'Company name match';
      const candidate: Ranked = {
        match: { company, field, kind, matchedValue, explanation },
        tier,
        score,
      };
      const previous = best.get(company.companyNumber);
      if (!previous || tier < previous.tier || (tier === previous.tier && score < previous.score))
        best.set(company.companyNumber, candidate);
    }
    if (browse) {
      for (const company of companies) add(company, null, 'browse', 0, 0);
    } else {
      const identifier = normalizeCompanyNumber(query);
      const suffixLike = /^(?:[A-Z]{3})?\d{6}$/.test(identifier);
      const numberLike =
        /^[UL][A-Z0-9]*\d[A-Z0-9]*$/.test(identifier) ||
        (/^[A-Z0-9]{20,22}$/.test(identifier) && /\d/.test(identifier)) ||
        suffixLike;
      for (const company of companies) {
        if (identifier === company.companyNumber) add(company, 'companyNumber', 'exact', 0, 0);
        else if (/^[A-Z0-9]+$/.test(identifier) && company.companyNumber.startsWith(identifier))
          add(company, 'companyNumber', 'partial', 3, 0);
        else if (suffixLike && company.companyNumber.endsWith(identifier))
          add(company, 'companyNumber', 'partial', 3, 0);
        else if (
          numberLike &&
          identifier.length >= 20 &&
          oneEditAway(identifier, company.companyNumber)
        )
          add(company, 'companyNumber', 'fuzzy', 4, 0);
      }
      // Identifier-shaped queries must not fall back to loose name matching.
      if (!numberLike) {
        const tokenMatches = tokens.map((token) => {
          const matches = new Map<string, number>();
          for (const word of vocabulary) if (word.startsWith(token)) matches.set(word, 0);
          const fuseScores = new Map(
            token.length >= 4
              ? fuse.search(token).map((result) => [result.item, result.score ?? 1])
              : [],
          );
          for (const word of vocabulary) {
            if (matches.has(word) || token.length < 4) continue;
            const longest = Math.max(token.length, word.length);
            if (oneEditAway(token, word))
              matches.set(word, 1 / longest + (fuseScores.get(word) ?? 0) * 0.001);
            // Two edits only for long words, retaining at least six characters
            // and at least 75% of the longer spelling. Short words stay strict.
            else if (
              longest >= 8 &&
              Math.min(token.length, word.length) >= 6 &&
              2 / longest <= 0.25 &&
              withinTwoEdits(token, word)
            ) {
              matches.set(word, 2 / longest + (fuseScores.get(word) ?? 0) * 0.001);
            }
          }
          return matches;
        });
        for (const entry of names) {
          if (!eligible(entry.company)) continue;
          if (entry.normalized === normalized) {
            add(entry.company, entry.field, 'exact', entry.field === 'name' ? 1 : 2, 0);
            continue;
          }
          const compactQuery = tokens.join('');
          if (compactQuery.length >= 4 && entry.compact.startsWith(compactQuery)) {
            add(
              entry.company,
              entry.field,
              'partial',
              3,
              entry.compact === compactQuery ? 0 : 0.001,
            );
          }
          const scores = tokenMatches.map((matches) =>
            Math.min(...entry.tokens.map((token) => matches.get(token) ?? Infinity)),
          );
          if (!scores.every(Number.isFinite)) continue;
          const fuzzy = scores.some((score) => score > 0);
          const score = scores.reduce((sum, value) => sum + value, 0) / scores.length;
          // Prefer a compact name in original order when all query terms match.
          const orderPenalty = entry.tokens.join(' ').includes(tokens.join(' ')) ? 0 : 0.01;
          add(
            entry.company,
            entry.field,
            fuzzy ? 'fuzzy' : 'partial',
            fuzzy ? 4 : 3,
            score + orderPenalty + Math.max(0, entry.tokens.length - tokens.length) * 0.001,
          );
        }
        // Retry only after normal matching fails, so P can still match Packaging.
        // Keep filters and pagination, and preserve the original input in the response.
        const words = normalized.split(' ');
        const lastWord = words.at(-1)!;
        const remaining = words.slice(0, -1).join(' ');
        const hasRealName = distinctiveTokens(remaining).some(
          (token) => token.length >= 2 && !isLegalPrefix(token),
        );
        if (!best.size && isLegalPrefix(lastWord) && hasRealName) {
          const fallback = search({ ...options, query: remaining });
          if (fallback.state !== 'invalid') return { ...fallback, query };
        }
      }
    }
    const ranked = [...best.values()].sort(
      (a, b) =>
        a.tier - b.tier || a.score - b.score || companyOrder(a.match.company, b.match.company),
    );
    const total = ranked.length;
    return {
      query,
      state: browse ? 'browse' : total ? 'results' : 'no-results',
      total,
      message: total
        ? `${total} ${total === 1 ? 'company' : 'companies'} found.`
        : `No companies found. Check the spelling or try a company number.${state || status ? ' Try clearing your filters.' : ''}`,
      results: ranked.slice(offset, offset + limit).map((result) => result.match),
    };
  }
  return Object.freeze({ search, states, statuses, count: companies.length });
}
