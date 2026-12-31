# Company Search — High-Level Architecture

Status: implemented and deployed. The code is public at `https://github.com/Coderandme/filesure-company-search` and the live application is at `https://filesure-company-search-pink-mu.vercel.app`. The initial production release used the Vercel CLI; the automatic GitHub-to-Vercel connection still requires repository access through Vercel's GitHub integration.

## 1. Overall approach

The static web application loads the supplied list of 600 companies and performs searches in the user's browser. It consists of a frontend, a search engine, and a bundled dataset. It does not need a custom backend, a database server, or an AI API.

```text
+----------------------------+
| User on phone or laptop    |
+-------------+--------------+
              | Opens the website
              v
+---------------------------------------------------------+
| Vercel: serves the static website over HTTPS              |
| HTML, CSS, JavaScript, and bundled company data           |
+---------------------------+-----------------------------+
                            | Downloads application
                            v
+---------------------------------------------------------+
| User's browser                                          |
|                                                         |
|  +---------------------------------------------------+  |
|  | FRONTEND                                          |  |
|  | Search box | State filter | Status filter          |  |
|  | Results | Match explanation | Empty/error states   |  |
|  +-------------------------+-------------------------+  |
|                            | Query and filters          |
|                            v                            |
|  +---------------------------------------------------+  |
|  | SEARCH ENGINE                                     |  |
|  | Normalize input -> Match -> Rank -> Filter         |  |
|  | Exact matches + typo-tolerant search               |  |
|  +-------------------------+-------------------------+  |
|                            | Reads                      |
|                            v                            |
|  +---------------------------------------------------+  |
|  | COMPANY DATA                                      |  |
|  | Validated records derived from companies.csv       |  |
|  | Search index built in browser memory               |  |
|  +---------------------------------------------------+  |
+---------------------------------------------------------+

Search results return to the frontend inside the browser.
Typing a search does not trigger an AI or backend API call.
```

## 2. Components we need

| Component | Responsibility | Implementation / deployment target |
| --- | --- | --- |
| Frontend | Render the page, collect input, show filters and distinguishable results | React with TypeScript |
| Styling | Responsive layout, typography, colours, focus states, and status indicators | CSS; styling approach can be finalized later |
| Search engine | Search current names, former names, and company numbers; tolerate typos and rank matches | Normalized token vocabulary, bounded edits with transpositions, Fuse.js tie scoring, and exact-match priority |
| Company data | Supply the 600 company records | Existing `companies.csv`, converted to validated JSON during the build |
| Build tooling | Compile the frontend and prepare static deployment files | Vite |
| Source control | Store source code, dataset, documentation, and authentic AI chat exports | Public GitHub repository |
| Hosting | Serve the public application without sign-in | Vercel connected to GitHub |

These components, the public GitHub repository, and Vercel production hosting are in place. The GitHub-triggered deployment connection shown below remains to be enabled; the current production release was uploaded with the Vercel CLI.

## 3. Frontend responsibilities

- A search field accepting a current name, former name, or company number.
- State and status filters that work together with search.
- Results showing the current name, company number, state, and status, with incorporation date and paid-up capital available to help distinguish companies.
- A former-name label when it explains why a company matched.
- A result count and a clear way to reset the search or filters.
- Helpful initial, no-results, and invalid-input states, including sensible handling of very long input.
- An accessible layout that supports keyboard use and works on phones and laptops.

## 4. Search and data flow

```text
+---------------------------+
| Search text + filters     |
+-------------+-------------+
              v
+---------------------------+
| Normalize search text     |
| Case, spacing, punctuation|
| Common name abbreviations |
+-------------+-------------+
              v
+---------------------------+
| Find and rank candidates  |
| Exact number/name first   |
| Former names and typos    |
+-------------+-------------+
              v
+---------------------------+
| Apply state/status filters|
+-------------+-------------+
              v
+---------------------------+
| Display ordered results   |
| Or useful no-results help |
+---------------------------+
```

Keep original company names and numbers unchanged for display. Use normalized copies for matching. Treat a company number as the unique record identifier: names are not unique in this dataset. Typo tolerance and ranking must be tuned against realistic examples so that weak matches do not look certain. An empty query should bypass fuzzy matching and display a useful browsing state that still respects filters.

The data preparation step checks required fields and unique company numbers, converts dates and capital values into consistent types, and preserves optional former names. It runs during development/build, rather than on a backend server. The browser builds the search index once when the application initializes and reuses it as the query changes.

## 5. Backend, database, and AI API

| Layer | Needed for this version? | Reason |
| --- | --- | --- |
| Custom backend / application API | No | The supplied data is static and small enough to search locally. There are no accounts or write operations in scope. |
| Database server | No | The CSV is the source of truth; bundled JSON supplies the website's records. |
| AI API | No | Name matching, typo tolerance, ranking, and filters can run predictably in the browser. |
| Web hosting | Yes | Vercel must serve the application and its data to visitors. |

Static hosting still uses normal network requests to download the website and bundled data. The search itself runs locally after loading. Because the dataset is delivered to the browser, visitors can inspect all supplied company records; this fits the provided fictional dataset.

If the product later needs private records, frequent live updates, accounts, or a much larger dataset, we should reassess a backend and database. Those additions are outside the current scope.

## 6. Development and deployment flow

```text
+-----------------------------+
| Local project               |
| Frontend + companies.csv    |
| Documentation + ai-chats/   |
+--------------+--------------+
               | Commit and push
               v
+-----------------------------+
| Public GitHub repository    |
| Source code and history     |
+--------------+--------------+
               | Connected deployment
               v
+-----------------------------+
| Vercel build                |
| Validate/convert CSV        |
| Build frontend with Vite    |
+--------------+--------------+
               | Publish build output
               v
+-----------------------------+
| Public HTTPS website        |
| No visitor sign-in required |
+-----------------------------+
```

GitHub stores the project; Vercel hosts the running website. GitHub Pages is not required for this arrangement. Dataset changes follow the same commit, build, and deploy process as code changes.

## 7. Verification before release

Verify search behaviour with exact names and numbers, former names, abbreviations, spelling mistakes, and unrelated input. Check duplicate-name results, combined filters, empty and very long queries, and no-results guidance. Verify responsive layouts and keyboard interaction, then confirm the deployed URL opens without authentication.

Keep the search logic separate from UI components so relevance can be tested directly. Include focused automated tests for ranking and filtering, alongside a production build check and browser verification.

## 8. Scope of this document

This document describes the implemented components and how they connect. See `README.md` for the folder structure and commands, and `search-behaviors.md` for matching and interface behaviour. The deployment diagram shows the intended automatic release workflow; the initial release used a CLI upload. The walkthrough video is handled by the project owner. AI chat files are extracted from recorded public messages, with an explicitly labelled security redaction of the one-time sign-in code; the unedited original remains local.
