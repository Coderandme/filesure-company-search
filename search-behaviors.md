# Expected Search Behaviours

This is the implemented behaviour contract, verified locally through core and desktop/mobile browser tests. Examples use the supplied company list. Public deployment remains pending; typo matching returns candidates rather than guaranteeing a user's intent.

## 1. Searchable fields

A query searches current company names, former names, and company numbers. State and status are separate filters. Search does not interpret natural-language instructions or search capital and incorporation dates.

## 2. Matching and relevance

| Behaviour | Example input | Expected outcome |
| --- | --- | --- |
| Exact company number | `U63241UP2023PTC100000` | The company with that number ranks first. It remains subject to selected filters. |
| Exact current name | `Chandika Textiles Private Limited` | All three records with this exact name appear before weaker name matches. |
| Exact former name | `Everline Foods Pvt Ltd` | Find `Quillon Agro India Private Limited`, number `U91543WB1991PTC100411`, and show the former name that matched. |
| Case and extra spaces | `  cHaNdIkA   TeXtIlEs  ` | Same matching and ranking as `Chandika Textiles`. |
| Common abbreviations and punctuation | `Chandika Textiles Pvt. Ltd.` | Treat `Pvt. Ltd.` as equivalent to `Private Limited` for matching. Preserve the registered name in results. |
| Partial name | `Chandika Textiles` | Return relevant companies containing those name terms; do not require the legal suffix. |
| Reordered terms | `Textiles Chandika` | Find the relevant Chandika Textiles companies. Original-order matches may rank higher. |
| Missing letter | `Chandka Textiles` | Include the exact-name Chandika Textiles records among the leading candidates. |
| Adjacent letters swapped | `Chandika Textiels` | Include the exact-name Chandika Textiles records among the leading candidates. |
| Former-name typo | `Everlne Foods` | Include the company formerly named `Everline Foods Pvt Ltd` among the leading candidates and identify the former-name match. |
| Company-number formatting | `u63241up2023ptc100000` | Match the same number regardless of letter case; ignore surrounding whitespace. |
| Company-number typo | `U63241UP2023PTC10000X` | Offer `U63241UP2023PTC100000` as a possible close match, explicitly labelled as such. Do not silently treat it as an exact identifier. |
| Partial company number | `U63241UP2023` | Include company numbers beginning with this prefix. Do not require a complete number. |
| Unrelated input | `zzzzqqqqxxxx` | Return no results, with useful guidance. Never return a company simply because it is the least bad candidate. |
| Legal suffix typos | `Chandika Textiles Privat Limted` | Normalize one-edit variants of Private and Limited while preserving registered display names. |
| Legal ending in progress | `Chandika Textiles Priv` or `Chandika Textiles Private Lim` | Search normally first. Only if there are no name matches, drop a trailing prefix of Private, Pvt, Limited, Ltd, Public, or LLP and retry when distinctive name content remains. Preserve input, filters, and pagination; normal matches such as Packaging for P win. |
| Extra words | `M/s The Chandika Textiles & Co Company P. Ltd.` | Ignore the added words and the P before Ltd; require a distinctive name token to remain. Filler-only input is invalid. |
| Short-word transposition | `Aarohan Argo` | Find Aarohan Agro companies; adjacent swapped letters count as one edit. |
| Two missing letters | `Chndka Textiles` | Find Chandika Textiles. Allow two edits only when the longer word has at least eight characters, the shorter has at least six, and the edit budget is at most 25% of the longer spelling. |
| Missing space | `Chandikatextiles` | Compare compact distinctive names literally, including current and former names. Do not apply broad fuzzy matching to compact names. |
| Formatted company number | `CIN: U63241-UP2023-PTC100000` | Strip a leading CIN label, spaces, and dashes. Match the original company number exactly. |
| Company-number ending | `100000` or `PTC100000` | Match literal endings: six digits, optionally preceded by the three-letter company type. Do not fuzzy-match short endings. |

Fuzzy matching produces candidates, not a guarantee of intent. More severe typos may produce multiple candidates or no results. Do not invent company names or silently rewrite the query.

### Ranking rules

1. Exact normalized company-number matches rank first.
2. Exact normalized current-name and former-name matches rank ahead of partial or fuzzy matches. If both are equally exact, current-name matches come first.
3. Strong partial matches rank ahead of weaker typo matches. A full matching company-number prefix counts as a strong partial match.
4. Distinctive name terms matter more than common legal words such as `Private` and `Limited`. A company sharing only a legal suffix should not be treated as a useful fuzzy match.
5. Ties have a stable order, using current name and then company number, so repeated searches do not shuffle equal matches.

Name edits are bounded by word length and company numbers use separate stricter rules. These examples and negative cases are checked in tests; one global fuzzy threshold is not used to decide all match types.

## 3. Duplicate names and result identity

Company number is the unique record identifier. Never merge records because they have the same current name, and never render the same company twice because multiple fields matched.

For `Chandika Textiles Private Limited`, keep these three exact-name records separate:

| Company number | State | Status |
| --- | --- | --- |
| `U63241UP2023PTC100000` | Uttar Pradesh | Strike Off |
| `U64234WB1998PTC181515` | West Bengal | Active |
| `U48131KA2018PTC181652` | Karnataka | Active |

Every result displays its current name, company number, state, and status. Incorporation date and paid-up capital provide additional distinguishing information. When a former name explains the match, display it alongside the current name. Dates and currency must be readable and preserve the underlying values.

## 4. Filters

- State and status filters use exact dataset values, with an `All states` and `All statuses` default.
- Both filters combine with AND: a result must satisfy the query, selected state, and selected status.
- Filters never relax automatically, including when they exclude an exact company-number match.
- Changing a filter preserves the query. Clearing the query preserves the filters. A separate reset action clears both the query and filters.
- Show the number of matching companies after filtering, even if only some results are currently displayed.
- If filters produce no results, count the same query without filters. When matches exist, show their real count and a Clear filters action; keep the excluded records hidden. When there are no unfiltered matches, explain that and hide Clear filters. Do not show close-name suggestions.

Concrete check: search for `Chandika Textiles Private Limited`, select `Karnataka` and `Active`, and retain `U48131KA2018PTC181652`. Select `Karnataka` and `Strike Off`, and show no results: none of the Karnataka records may bypass the status filter.

## 5. Empty, short, and unusual input

| Input or state | Expected behaviour |
| --- | --- |
| Empty or whitespace-only query | Browse the dataset, subject to filters, in stable alphabetical order. The initial total is 600. Results may be paginated or progressively displayed. |
| One character | Ask for at least two characters for text search; do not perform fuzzy matching or show a misleading no-results message. Keep filters available. |
| Two characters | Allow literal name/prefix and company-number prefix matching, with fuzzy matching disabled to reduce noise. |
| Punctuation only | Explain that the user should enter a company name or number; do not treat it as a meaningful fuzzy query. |
| Only common legal terms, such as `Pvt Ltd` | Ask for a distinctive part of the company name or its number. |
| Very long query | Limit: 200 characters. Explain the limit and avoid searching an over-limit value, including pasted input. Do not silently truncate and search a different query. |
| HTML-like input | Treat it as plain text. It must never execute as markup or script. |
| No matches | Show the query, suggest checking spelling or using a company number, and offer to clear active filters where relevant. |

## 6. Interaction and reliability

- Update results as the user types; pressing Enter must not reload the page or clear input.
- Keep focus in the search field while results update. Make search, filters, and reset controls keyboard accessible.
- Always render results for the latest query and filters; older work must not replace newer results.
- Perform matching locally after the application and data load. No AI API or backend search requests are required.
- Initialize and reuse the search index rather than rebuilding it on every keystroke.
- If company data cannot be prepared, fail the build with a useful diagnostic. An unexpected runtime initialization failure should show an error state, not `No results`.

## 7. Verification

Use focused automated checks for the matching examples, exact-match priority, stable ordering, duplicate preservation, combined filters, and negative cases. For fuzzy examples, assert that the expected records appear among leading candidates; do not assert that every other result must disappear unless the query or filters justify it.

Then verify the connected interface for keyboard use, phone layouts, helpful messages, and responsive typing. Measure search speed on the actual dataset before setting a numerical performance target.

On phones (680px and below), hide the statistics box and use a smaller headline to bring search higher. Visible text is at least 12px; the search input remains 16px to avoid focus zoom on mobile browsers.
