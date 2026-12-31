import type { Company } from '../core/company';
import { createSearchEngine } from '../core/search';
import dataUrl from '../data/companies.json?url';

export type SearchEngine = ReturnType<typeof createSearchEngine>;
let initialization: Promise<SearchEngine> | undefined;

export function loadSearchEngine(): Promise<SearchEngine> {
  return (initialization ??= fetch(dataUrl)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Company data request failed: ${response.status}`);
      const data: unknown = await response.json();
      if (!Array.isArray(data) || !data.length)
        throw new Error('Company data is empty or invalid.');
      return createSearchEngine(data as Company[]);
    })
    .catch((error) => {
      initialization = undefined;
      throw error;
    }));
}
