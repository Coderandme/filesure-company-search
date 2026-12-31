import { oneEditAway } from './edit-distance.js';

const LEGAL_TERMS = new Set(['private', 'limited', 'public', 'llp']);
const NOISE_TERMS = new Set(['the', 'co', 'company']);

function canonicalLegalTerm(token: string): string {
  if (token === 'pvt') return 'private';
  if (token === 'ltd') return 'limited';
  // Only long tokens near these two known suffixes are normalized. Do not
  // broadly autocorrect distinctive company words or short abbreviations.
  if (token.length >= 5) {
    for (const legal of ['private', 'limited']) if (oneEditAway(token, legal)) return legal;
  }
  return token;
}

export function normalizeName(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\bm\s*\/\s*s\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .map(canonicalLegalTerm)
    .filter(
      (token, index, tokens) =>
        !NOISE_TERMS.has(token) && !(token === 'p' && tokens[index + 1] === 'limited'),
    )
    .join(' ');
}

export function normalizeCompanyNumber(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/^CIN(?=[:\s-]|[UL]\d)[:\s-]*/, '')
    .replace(/[\s-]+/g, '');
}

export function distinctiveTokens(normalized: string): string[] {
  return normalized.split(' ').filter((token) => token && !LEGAL_TERMS.has(token));
}
