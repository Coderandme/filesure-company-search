# Company Search

A responsive directory for finding companies by current name, former name, or company number, with spelling tolerance and state/status filters. Built for CAs, lawyers, and business owners using a supplied dataset of **600 fictional Indian companies**.

**[Live demo](https://filesure-company-search-pink-mu.vercel.app)** · [Architecture](architecture.md) · [Search behaviour](search-behaviors.md)

## Features

- Search names and company numbers with support for common typos, abbreviations, missing spaces, and formatted CINs.
- Keep matching results visible while legal endings such as Private Limited or Pvt Ltd are being typed.
- Filter by state and status, with helpful guidance when filters exclude otherwise matching companies.
- Distinguish similarly named companies through unique numbers, status, state, incorporation date, and paid-up capital.
- Browse paginated results on desktop and mobile, with keyboard navigation and accessible result announcements.

## How it works

React and TypeScript provide the interface, Vite builds the static site, and the search engine combines a Fuse.js vocabulary index with normalization, bounded edit matching, and explicit ranking rules.

`companies.csv` is validated and converted to JSON automatically at development startup and build time. The browser loads the records once and searches locally. This suits the small, fixed dataset and keeps searches fast without a backend, database server, API keys, or AI API costs.

## Getting started

Requires **Node.js 20.12 or newer** and npm.

```sh
git clone https://github.com/Coderandme/filesure-company-search.git
cd filesure-company-search
npm ci
npm run dev
```

Open the URL printed by Vite, normally `http://127.0.0.1:5173`.

## Build and verification

| Command | Purpose |
| --- | --- |
| `npm run check` | Validate data, check TypeScript, and run core tests |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test:e2e` | Run desktop/mobile browser and accessibility checks |
| `npm run benchmark` | Measure local search performance |

Run the build before browser tests. Browser tests require installed Google Chrome and use an emulated mobile viewport. The suite includes **61 core tests and 26 browser checks**; automated accessibility checks complement manual review.

## Documentation

- [Architecture](architecture.md): components, data flow, and deployment.
- [Search behaviour](search-behaviors.md): matching rules, examples, and edge cases.
- [Engineering reference](docs/engineering.md): file structure, data validation, search API, and implementation decisions.
- [AI chat export](ai-chats/README.md): recorded development conversations and export provenance.

## Deployment

Hosted on Vercel using the CLI. Automatic GitHub deployments still require connecting the repository in the Vercel project's Git settings. The site works publicly without sign-in. AI chats are kept in GitHub and excluded from Vercel uploads.

## Attribution

The application uses [Filesure's official logo](https://www.filesure.in/brand/ds-filesure-logo.png). Company records are fictional demonstration data, not official registry information. DM Sans and Manrope fonts are bundled locally through Fontsource.
