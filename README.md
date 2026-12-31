# Company Search

Company search over the supplied list of 600 fictional companies. The React frontend, validated data preparation, and local search engine are implemented and deployed publicly on Vercel.

Live website: [Company Search](https://filesure-company-search-pink-mu.vercel.app).

Source repository: [Coderandme/filesure-company-search](https://github.com/Coderandme/filesure-company-search).

The current production deployment was published through the Vercel CLI. Automatic deployments from GitHub are not connected yet: Vercel needs repository access through its GitHub integration. To enable them, connect this repository in the Vercel project's Git settings. Until then, deploy changes using the CLI.

## Run locally

Requires Node.js 20.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://127.0.0.1:5173`). Development startup prepares the dataset automatically. For a production build and local preview:

```sh
npm run build
npm run preview
```

Vite 6 supports the current Node.js 20.12 development runtime. Dependencies and fonts are installed locally and locked in `package-lock.json`.

To verify or demonstrate the core independently:

```sh
npm run check
npm run search -- "Chandka Textiles"
npm run search -- "Chandika Textiles" "Karnataka" "Active"
npm run search -- "Everlne Foods"
npm run search -- "U63241UP2023PTC10000X"
```

`npm run check` prepares the data, checks TypeScript, and runs the acceptance tests. `npm run search` is a terminal demonstration of the real engine, not a web server. Query, state, and status are positional arguments; omit filters or use an empty string for an unselected filter.

## Project structure

```text
companies.csv                  Original source of truth
scripts/lib/parse-companies.ts CSV parsing and validation (build time only)
scripts/prepare-data.ts        Generate the validated JSON dataset
scripts/search.ts              Terminal demonstration
scripts/benchmark.ts           Local timing measurement
src/core/company.ts            Company data types
src/core/normalize.ts          Search normalization and distinctive terms
src/core/search.ts             Reusable search engine
src/data/companies.json        Generated locally; excluded from Git
src/ui/                       React page, search controls, cards, and styles
src/ui/engine.ts               Load bundled data and initialize search once
src/main.tsx                   Browser application entry point
tests/                        Data and search acceptance tests
tests/browser/                Desktop and mobile integration/accessibility tests
playwright.config.ts          Production-preview browser test configuration
architecture.md               High-level architecture
search-behaviors.md            Agreed behaviour examples
```

## Data preparation

`npm run data:prepare` reads the CSV and writes `src/data/companies.json`. It checks headers, required values, company-number format and uniqueness, calendar dates, statuses, and non-negative integer capital. Malformed input produces a diagnostic and a nonzero exit code. Quoted CSV values and optional former names are supported. Dates remain ISO calendar strings to avoid timezone shifts; capital becomes a number. Original display names remain unchanged.

Generated JSON is not manually edited or committed. Development startup and the production build run data preparation automatically. Vite emits the validated JSON as a static asset; the browser downloads it once to initialize the engine. Data loading can be retried after a failure. No database or application server is needed.

The source CSV is committed so a fresh checkout and Vercel build can reproduce the application. The private assignment file `Project scope.txt`, local tools, environment files, dependencies, and build/test output are ignored. Original Excel files are not required; the provided company list is CSV.

## Search interface

```ts
import { createSearchEngine } from './src/core/search';
import companies from './src/data/companies.json';
import type { Company } from './src/core/company';

// Use the validated generated records; create the engine once, outside render.
const engine = createSearchEngine(companies as Company[]);
const response = engine.search({
  query: 'Chandka Textiles',
  state: 'Karnataka',
  status: 'Active',
  offset: 0,
  limit: 20,
});
```

The engine exposes `states`, `statuses`, and `count`. A response contains the original query, a state (`browse`, `results`, `no-results`, or `invalid`), a message, the total after filtering, and a page of results. Each result includes the company, matching field and value, match kind, and an explanation. These values are plain data; the frontend must render user input as text.

Empty or omitted state/status strings mean no filter. Supplied filters match dataset values exactly. Core defaults are offset 0 and limit 20; the frontend displays eight companies per page. An empty query browses all eligible records. The frontend handles UI state, reset controls, Indian currency formatting, calendar dates, keyboard focus, and loading/error presentation. Search runs synchronously against current input to avoid stale responses.

## Frontend behaviour

- Responsive cards show each company's unique number, state, status, incorporation date, and paid-up capital. Former-name and approximate-number matches carry explanations.
- Search updates as you type. Submitting with Enter preserves the page and input.
- Changing the query or filters resets pagination. Clearing only the query preserves filters; `Reset all` clears both.
- Initial browsing, no results, invalid input, loading, and loading errors have distinct states. Failed data loading offers a retry action. An empty filtered search checks the unfiltered count and offers Clear filters only if it would reveal matches; excluded companies remain hidden.
- Controls have labels, visible keyboard focus, and live result-count announcements. Pagination moves focus to the updated results heading. Input remains focused while typing.
- Both typefaces are bundled locally, with system fallbacks. No third-party requests or AI API calls are needed to use the page.
- The page labels the supplied dataset as fictional demonstration data.
- On phones, the statistics box is hidden, the headline is smaller, and visible text is at least 12px.

## Matching decisions

- Normalize case, punctuation, whitespace, `Pvt`/`Ltd` abbreviations, and one-edit legal suffix typos while retaining original display values. Ignore M/s, The, Co, Company, and P before Ltd, but reject input containing only filler/legal words.
- Search distinctive name tokens using one reusable Fuse.js vocabulary index. Require every query term to have a matching token, so shared legal suffixes cannot rescue unrelated input. Word order can differ.
- Require bounded whole-token edits for fuzzy candidates, with adjacent transpositions counted as one edit. Tokens of at least four characters allow one edit. Two edits require a longer word of at least eight characters, a shorter word of at least six, and an edit budget at most 25% of the longer spelling. Fuse.js vocabulary scores refine ties among candidates passing those bounds. Two- and three-character tokens use literal token prefixes only.
- Match missing spaces using literal compact distinctive names, including former names. Do not fuzzy-match arbitrary compact strings.
- Keep results visible while legal endings are being typed: after a name search returns no matches, retry without its final word only when that word starts a known legal ending and distinctive name content remains. Normal name matches (for example P matching Packaging) take priority. Preserve the original input, filters, and pagination.
- Rank exact numbers first, followed by exact current names, exact former names, strong partial matches, and fuzzy candidates. Break equal relevance by current name and company number.
- Search company numbers separately: remove a leading CIN label, spaces, and dashes; allow exact matches, literal prefixes, six-digit endings optionally preceded by a three-letter company type, and near-complete numbers differing by at most one edit (including adjacent transposition). Approximate full numbers are labelled as possible matches. Endings match literally; multiple candidates can be returned.
- Apply both filters strictly. Deduplicate by company number, retaining distinct records with duplicate names and the best explanation when multiple fields match.
- Return explicit guidance for short, punctuation-only, legal-only, and over-200-character input. Do not force a candidate when no match qualifies.

Fuse scores are internal ordering signals, not probabilities or claims of certainty. Severe misspellings, unfamiliar abbreviations, semantic requests, and arbitrary identifier fragments are not guaranteed to match. No AI API or network requests are made by the engine.

See the [Fuse.js fuzzy search documentation](https://www.fusejs.io/fuzzy-search.html) and [CSV parser options](https://csv.js.org/parse/options/) for the underlying library configuration.

## Verification

```sh
npm run check
npm run build
npm run test:e2e
npm run benchmark
npm audit
```

Core tests cover the supplied-data counts, malformed CSV, duplicate identifiers, exact and fuzzy matching, former-name explanations, duplicate names, ranking, filters, pagination, and invalid input. The benchmark runs 700 searches after warm-up over the supplied dataset and prints initialization, median, 95th percentile, and maximum timings. It measures Node.js execution locally.

Browser tests run against the production build using installed Google Chrome, on desktop and an emulated mobile viewport. They check connected search/filter behaviour, pagination, keyboard navigation, input handling, narrow-screen overflow, data-loading recovery, browser errors, external requests, and automated axe WCAG A/AA rules. They save screenshots under `test-results/` for review. Mobile emulation does not replace testing on a physical phone, and automated accessibility checks are not a complete manual accessibility audit.

Run `npm run build` before `npm run test:e2e`. Chrome must be installed, or adjust the Playwright browser channel for your environment. `npm run format` formats the frontend and browser tests for review.

## Branding

The header and footer use an unmodified local copy of the [logo served by Filesure's official website](https://www.filesure.in/brand/ds-filesure-logo.png), stored at `public/filesure-logo.png`. It replaces the initial placeholder mark. The favicon is a generic directory/building icon. The header says Sample data and the page retains its fictional-data notice. No live company data was imported from Filesure.
