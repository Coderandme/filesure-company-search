import { useEffect, useMemo, useRef, useState } from 'react';
import { loadSearchEngine, type SearchEngine } from './engine';
import { SearchPanel } from './SearchPanel';
import { CompanyCard } from './CompanyCard';
import { Icon } from './Icon';

const PAGE_SIZE = 8;
export function App() {
  const [engine, setEngine] = useState<SearchEngine | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [state, setState] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    loadSearchEngine()
      .then((value) => {
        if (active) setEngine(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  // The core is synchronous: each render uses precisely the current query and filters.
  const response = useMemo(
    () => engine?.search({ query, state, status, offset: page * PAGE_SIZE, limit: PAGE_SIZE }),
    [engine, query, state, status, page],
  );
  // Count excluded matches only when it can explain an empty filtered result.
  // These records are never rendered until the user explicitly clears filters.
  const unfilteredTotal = useMemo(() => {
    if (
      !engine ||
      !response ||
      response.state === 'invalid' ||
      response.total ||
      !(state || status)
    )
      return null;
    return engine.search({ query, limit: 1 }).total;
  }, [engine, response, query, state, status]);
  const noMatchMessage =
    unfilteredTotal === null
      ? 'Check the spelling, try a shorter name or use the company number.'
      : unfilteredTotal > 0
        ? `No matches with these filters. ${unfilteredTotal} ${unfilteredTotal === 1 ? 'company matches' : 'companies match'} without them.`
        : 'No company matches, even without filters. Check the spelling or try the company number.';
  const reset = () => {
    setQuery('');
    setState('');
    setStatus('');
    setPage(0);
  };
  const changePage = (next: number) => {
    setPage(next);
    resultsHeading.current?.focus();
    resultsHeading.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  };
  const invalid = response?.state === 'invalid';
  const empty = response && response.total === 0 && !invalid;
  const totalPages = response ? Math.ceil(response.total / PAGE_SIZE) : 0;

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to company search
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a href="./" className="wordmark" aria-label="Filesure company directory home">
            <img src="/filesure-logo.png" alt="FileSure" width="170" height="25" />
          </a>
          <div className="header-divider" />
          <span className="header-title">Company directory</span>
          <span className="sample-badge">Sample data</span>
        </div>
      </header>
      <main id="main" className="main-container">
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> BUSINESS, WITH CLARITY
            </p>
            <h1 id="page-title">
              The right company.
              <br />
              <span>Without the guesswork.</span>
            </h1>
            <p className="hero-description">
              Start with a name. Find the details that matter.
              <br className="desktop-break" /> Search current names, former names and company
              numbers.
            </p>
          </div>
          <aside className="directory-note" aria-label="About this directory">
            <div className="note-heading">
              <span className="note-icon">
                <Icon name="building" size={22} />
              </span>
              <span>A clearer view of business</span>
            </div>
            <p>
              Similar names. Different companies.
              <br />
              Know exactly which one you’re looking at.
            </p>
            <div className="directory-stats">
              <div>
                <strong>600</strong>
                <span>companies</span>
              </div>
              <div>
                <strong>10</strong>
                <span>states</span>
              </div>
              <div>
                <strong>90</strong>
                <span>former names</span>
              </div>
            </div>
          </aside>
        </section>
        <SearchPanel
          engine={engine}
          query={query}
          state={state}
          status={status}
          invalid={!!invalid}
          onQuery={(value) => {
            setQuery(value);
            setPage(0);
          }}
          onState={(value) => {
            setState(value);
            setPage(0);
          }}
          onStatus={(value) => {
            setStatus(value);
            setPage(0);
          }}
          onReset={reset}
        />
        <section
          className="results-section"
          aria-labelledby="results-heading"
          aria-busy={!engine && !failed}
        >
          <div className="results-toolbar">
            <div>
              <h2 id="results-heading" ref={resultsHeading} tabIndex={-1}>
                {query.trim() ? 'Search results' : 'Explore companies'}
                {response && !invalid && <span className="count-badge">{response.total}</span>}
              </h2>
              <p role="status" aria-live="polite" aria-atomic="true">
                {!engine
                  ? failed
                    ? 'The directory could not be loaded.'
                    : 'Preparing your company directory…'
                  : invalid
                    ? 'Refine your search to see matching companies.'
                    : response?.total
                      ? `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, response.total)} of ${response.total} companies${state ? ` in ${state}` : ''}${status ? ` · ${status}` : ''}`
                      : noMatchMessage}
              </p>
            </div>
            <span className="sort-label">
              {query.trim() ? 'Best matches first' : 'Alphabetical order'}
              <span aria-hidden="true"> ↓</span>
            </span>
          </div>
          <p id="query-error" className={invalid ? 'validation-message' : 'sr-only'}>
            {invalid ? response.message : ''}
          </p>
          {!engine && (
            <div className="empty-state" role={failed ? 'alert' : undefined}>
              <span className="empty-icon">
                <Icon name="building" size={28} />
              </span>
              <h3>{failed ? 'The directory couldn’t load' : 'Getting things ready'}</h3>
              <p>
                {failed
                  ? 'Please try again. Your search will stay here.'
                  : 'Preparing 600 company records for your search.'}
              </p>
              {failed && (
                <button
                  className="primary-button"
                  onClick={() => {
                    setFailed(false);
                    setAttempt((value) => value + 1);
                  }}
                >
                  Try again
                </button>
              )}
            </div>
          )}
          {invalid && (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="search" size={28} />
              </span>
              <h3>Let’s narrow it down</h3>
              <p>{response.message}</p>
              <button className="text-button" onClick={reset}>
                Start a new search <Icon name="arrow" size={16} />
              </button>
            </div>
          )}
          {empty && (
            <div className="empty-state">
              <span className="empty-icon">
                <Icon name="search" size={28} />
              </span>
              <h3>No companies found</h3>
              {query.trim() && <p className="empty-query">No matches for “{query}”.</p>}
              <p>{noMatchMessage}</p>
              {unfilteredTotal !== null && unfilteredTotal > 0 && (
                <button
                  className="primary-button"
                  onClick={() => {
                    setState('');
                    setStatus('');
                    setPage(0);
                  }}
                >
                  Clear filters
                </button>
              )}
              <button className="text-button" onClick={reset}>
                Reset search <Icon name="arrow" size={16} />
              </button>
            </div>
          )}
          {!!response?.total && (
            <>
              <ul className="results-grid">
                {response.results.map((match) => (
                  <CompanyCard key={match.company.companyNumber} match={match} />
                ))}
              </ul>
              <nav className="pagination" aria-label="Results pages">
                <span>
                  Page {page + 1} of {totalPages}
                </span>
                <div>
                  <button disabled={page === 0} onClick={() => changePage(page - 1)}>
                    <span className="previous-icon">
                      <Icon name="chevron" size={16} />
                    </span>{' '}
                    Previous
                  </button>
                  <button disabled={page + 1 >= totalPages} onClick={() => changePage(page + 1)}>
                    Next <Icon name="chevron" size={16} />
                  </button>
                </div>
              </nav>
            </>
          )}
        </section>
        <div className="dataset-notice">
          <Icon name="check" size={16} />
          <p>
            A demonstration directory of fictional companies. These records are not official company
            information.
          </p>
        </div>
      </main>
      <footer className="site-footer">
        <div>
          <img
            className="footer-logo"
            src="/filesure-logo.png"
            alt="FileSure"
            width="105"
            height="16"
          />
          <span>A little more clarity. A better next step.</span>
        </div>
        <span>Company directory · Sample data</span>
      </footer>
    </>
  );
}
