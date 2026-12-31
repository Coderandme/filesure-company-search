import { useRef } from 'react';
import { MAX_QUERY_LENGTH } from '../core/search';
import type { SearchEngine } from './engine';
import { Icon } from './Icon';

interface Props {
  engine: SearchEngine | null;
  query: string;
  state: string;
  status: string;
  invalid: boolean;
  onQuery: (value: string) => void;
  onState: (value: string) => void;
  onStatus: (value: string) => void;
  onReset: () => void;
}
export function SearchPanel({
  engine,
  query,
  state,
  status,
  invalid,
  onQuery,
  onState,
  onStatus,
  onReset,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="search-panel" aria-label="Search and filter companies">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <label htmlFor="company-search" className="search-label">
          Find a company
        </label>
        <div className={`search-input-wrap ${invalid ? 'input-invalid' : ''}`}>
          <Icon name="search" size={23} />
          <input
            ref={input}
            id="company-search"
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Company name, former name or company number"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            aria-describedby="search-hint query-error"
            aria-invalid={invalid}
            disabled={!engine}
          />
          {query && (
            <button
              type="button"
              className="icon-button clear-query"
              aria-label="Clear search"
              onClick={() => {
                onQuery('');
                input.current?.focus();
              }}
            >
              <Icon name="close" size={18} />
            </button>
          )}
          <button className="search-button" type="submit" disabled={!engine} aria-label="Search">
            <span className="search-button-label">Search</span> <Icon name="arrow" size={18} />
          </button>
        </div>
        <div className="input-hints">
          <p id="search-hint">A small spelling mistake? You can still find the right match.</p>
          {query.length > MAX_QUERY_LENGTH - 30 && (
            <span className={query.length > MAX_QUERY_LENGTH ? 'limit-error' : ''}>
              {query.length}/{MAX_QUERY_LENGTH}
            </span>
          )}
        </div>
        <div className="examples">
          <span>Try a search</span>
          {['Chandika Textiles', 'Everline Foods', 'U63241UP2023PTC100000'].map((example) => (
            <button
              key={example}
              type="button"
              disabled={!engine}
              onClick={() => {
                onQuery(example);
                input.current?.focus();
              }}
            >
              {example}
              <Icon name="arrow" size={13} />
            </button>
          ))}
        </div>
        <div className="filters">
          <span className="filter-label">
            <Icon name="filter" size={18} /> Narrow your search
          </span>
          <div className="select-field">
            <label htmlFor="state-filter">State</label>
            <select
              id="state-filter"
              value={state}
              onChange={(event) => onState(event.target.value)}
              disabled={!engine}
            >
              <option value="">All states</option>
              {engine?.states.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
          <div className="select-field">
            <label htmlFor="status-filter">Status</label>
            <select
              id="status-filter"
              value={status}
              onChange={(event) => onStatus(event.target.value)}
              disabled={!engine}
            >
              <option value="">All statuses</option>
              {engine?.statuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
          {(query || state || status) && (
            <button
              type="button"
              className="reset-button"
              onClick={() => {
                onReset();
                input.current?.focus();
              }}
            >
              Reset all
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
