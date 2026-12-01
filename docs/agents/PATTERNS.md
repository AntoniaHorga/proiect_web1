# Patterns — proiect_web1

<!-- graffino-agentic:begin v1 -->
> How we build things here. Copy only `approved` entries. `candidate` = seen once or
> not yet confirmed; agents add these freely. Promotion needs the user's OK.
<!-- graffino-agentic:end -->

## Index
- PATTERN-001 · Plan before build for non-trivial changes · approved
- PATTERN-002 · Zero raw hex in mock CSS — all values through CSS custom properties · candidate
- PATTERN-003 · Database tests run in rolled-back transactions on a *_test database · candidate
- PATTERN-004 · Public URLs are built from budget codes and year, never from database ids · candidate
- PATTERN-005 · Any change to the parser's output increases PARSER_VERSION · candidate
- PATTERN-006 · Every protected page and every Server Action calls requireRole() itself · candidate
- PATTERN-007 · E2E tests write only rows they can name, on the *_test database · candidate
- PATTERN-008 · A Server Action reads its form through one read*Form function that names every accepted field · candidate
- PATTERN-009 · Route Handlers and pages share one read function; the handler only parses and serialises · candidate
- PATTERN-010 · View changes are links with scroll={false}; a selection inside a view is written with history.replaceState · candidate
- PATTERN-011 · Canvas charts read the DESIGN.md tokens on the client and again on a theme change · candidate
- PATTERN-012 · A control bar keeps every slot in place: empty slots, and the bold width reserved · candidate
- PATTERN-013 · A forged Server Action test reads the form from a no-JavaScript page and has a control request · candidate
- PATTERN-014 · Header links go through HeaderLink, which marks the current section with aria-current="page" · candidate
- PATTERN-015 · A link that must land at a section scrolls in code after navigation, not with a hash · candidate
- PATTERN-016 · A page checks its URL before its own Suspense boundary, so notFound() sends a real 404 · candidate

---

## PATTERN-001 · Plan before build for non-trivial changes
- **Status:** approved
- **Use when:** Any modification touching more than a few lines, involving structural changes or architectural choices.
- **How:** Run `/plan` to specify approach, files, and tests; obtain user approval; then execute via `/build`.
- **Example:** AGENTS.md:23
- **Why:** Prevents regressions, eliminates speculative code, and guarantees user alignment before editing.
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## PATTERN-002 · Zero raw hex in mock CSS — all values through CSS custom properties
- **Status:** candidate
- **Use when:** Authoring or updating any mock HTML file in `docs/design/mocks/`.
- **How:** Declare every colour, shadow, and radius as a CSS custom property in `:root` (and override in `html.dark`). Outside those two blocks, use only `var(--token-name)`. Fixed-identity tokens (e.g. `--brand-primary-fixed`) go in `:root` only and are never overridden. Run the hex-audit script to verify before committing.
- **Example:** `docs/design/mocks/01-dashboard.html` after fix/mock-design-compliance (commit e20dbfe)
- **Why:** Guarantees theme-switching works without touching component CSS, enables contrast-compliant dark mode without duplication, and makes WCAG audits scriptable.
- **Source:** build session 2026-11-24 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-003 · Database tests run in rolled-back transactions on a *_test database
- **Status:** candidate
- **Use when:** Writing any test that talks to PostgreSQL, locally or in CI.
- **How:** Read the URL from `TEST_DATABASE_URL` and refuse to run unless the database name ends in `_test`. Apply migrations with Drizzle's `migrate` (already-applied ones are skipped). Run each test inside `inRollback()` (a transaction ended by `tx.rollback()`), and test refused statements with `expectRefused()` inside a savepoint, asserting the constraint name. Code under test accepts a transaction handle (`Db | Tx`) so its own transactions become savepoints. Never drop or truncate.
- **Example:** `tests/integration/db.test.ts`
- **Why:** Tests leave no data behind, never touch the dev database, and need no destructive clean-up.
- **Source:** build session 2026-11-25 (user asked for the no-delete approach) · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-004 · Public URLs are built from budget codes and year, never from database ids
- **Status:** candidate
- **Use when:** Any route, link, canonical URL, export or structured-data identifier that points to a budget year, chapter or line.
- **How:** Build the path from the fiscal year and the dotted codes (`functional_code`, `economic_code`, and the block for expenses), e.g. `/explorator?an=2025&cod=70.02.05`. Never expose `expense_lines.id`, `revenue_lines.id` or `import_batches.id`: they change on every re-import.
- **Example:** none yet (no routes); decided in the review of PR #1, 2026-11-25. All six imports have no duplicate code tuple per import and block (checked 2026-11-25).
- **Why:** Stable, readable URLs that survive re-imports and that search engines and AI assistants can cite.
- **Source:** user, review of PR #1 · confidence medium (no implementation yet)
- **Confirmed:** 2026-12-01

## PATTERN-005 · Any change to the parser's output increases PARSER_VERSION
- **Status:** candidate
- **Use when:** Changing `src/lib/budget/parse.ts` (or anything it calls) in a way that changes what it returns for the same file: lines, codes, names, flags, amounts.
- **How:** Increase `PARSER_VERSION` in `src/lib/budget/parse.ts` and add one line to its comment saying what changed. `npm run db:import` then re-parses every file into a new batch (`parser_version` = new value) and keeps the old batch unchanged; switching the published batch is the publication route's job (Q-009). Refactors with identical output do not change the version.
- **Example:** `PARSER_VERSION = 2` (raw name fragments, `nameParts`), commit for review findings 2–4 of PR #1.
- **Why:** The import skips a file already stored with the same sha256 and parser version, so without the bump a parser fix would never reach the stored data.
- **Source:** user, review of PR #1, 2026-11-25 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-006 · Every protected page and every Server Action calls requireRole() itself
- **Status:** candidate
- **Use when:** Any page, Route Handler or Server Action that needs a logged-in user or the admin.
- **How:** Call `await requireRole('user' | 'admin', '<path>')` from `src/server/guard.ts` as the first statement. Do not rely on a layout, a parent page or `proxy.ts`: a Server Action can be posted directly, without the page that renders its form. A visitor is redirected to `/login?next=<path>`; a user without the role gets `notFound()`. The decision itself is the pure `authorize()` in `src/lib/auth/authorize.ts`, unit-tested on the full role matrix.
- **Example:** `src/app/admin/page.tsx`, `src/app/admin/actions.ts`; E2E proof in `tests/e2e/auth.spec.ts` ("the reset Server Action refuses a user session").
- **Why:** D-017 requires route checks on the server; layouts do not run for action requests.
- **Source:** build session 2026-11-29 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-007 · E2E tests write only rows they can name, on the *_test database
- **Status:** candidate
- **Use when:** A Playwright test needs data that the app commits (accounts, sessions), so a rollback is not possible.
- **How:** Run `next start` with `DATABASE_URL` = `TEST_DATABASE_URL` (refuse anything not ending in `_test`). Every row the suite creates is recognisable (users with an `@e2e.test` email, unique per test via a timestamp). The global setup migrates and seeds the E2E admin; the global teardown deletes exactly those rows (dependent rows cascade). Never truncate or drop.
- **Example:** `playwright.config.ts`, `tests/e2e/fixtures.ts`, `tests/e2e/global-teardown.ts`
- **Why:** Keeps PATTERN-003's promise (the test database holds what it held before) where a transaction cannot be used.
- **Source:** build session 2026-11-29 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-008 · A Server Action reads its form through one read*Form function that names every accepted field
- **Status:** candidate
- **Use when:** A Server Action takes form fields that decide a state change, especially one with a gate (publication, moderation).
- **How:** Put a pure `read<Thing>Form(formData)` next to the database function. It reads only the named fields, validates them (ids with `parseUserId`-style strict parsing) and returns a typed object or `null`. Everything the gate depends on (statuses, roles) is read from the database inside the transaction, never from the form. Test that extra fields (e.g. `reconciliation_status`) are ignored.
- **Example:** `readPublishForm` and `publishBatch` in `src/db/publish.ts`; `tests/integration/publish.test.ts` ("readPublishForm (Q-009)").
- **Why:** Q-009: the client must never be able to set the state the gate checks.
- **Source:** build session 2026-11-29 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-009 · Route Handlers and pages share one read function; the handler only parses and serialises
- **Status:** candidate
- **Use when:** A screen shows data that is also offered as a REST endpoint (a C- contract).
- **How:** Put the query in `src/db/<thing>-queries.ts` as a function taking `Db | Tx` (testable with PATTERN-003). The page calls it directly (no HTTP call to its own API). The Route Handler only reads its parameters with the same pure `read*` functions as the page (`src/lib/budget/view-params.ts`), calls the function, and answers with `jsonResponse` (`src/server/json.ts`: bigint → string of bani). Errors are `{ error: "<code>" }` with 400 / 404.
- **Example:** `src/app/api/sinteza/route.ts` and `src/app/(buget)/page.tsx` over `getSummary` in `src/db/budget-queries.ts`.
- **Why:** One SQL definition per indicator (D-011) behind both the screen and the contract; the contract cannot drift from what the screen shows.
- **Source:** build session 2026-11-30 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-010 · View changes are links with scroll={false}; a selection inside a view is written with history.replaceState
- **Status:** candidate
- **Use when:** A screen whose state is in the URL (PATTERN-004) has controls that change the view (year, view, filter, drill-down) or select an item without changing the data.
- **How:** A control that changes the data is a `next/link` `<Link href={…} scroll={false}>` built by one href function (e.g. `explorerHref`), so the server renders the new view and the page does not jump to the top. A selection that only changes what the page highlights is client state, written to the URL with `window.history.replaceState` (no new history entry, no server round trip); the server reads it on load (`sel`). Read the parameters with one `read*Params` function that names the bad parameter.
- **Example:** `src/app/(buget)/explorator/filter-bar.tsx`, `explorer-view.tsx` (`select`), `src/lib/budget/view-params.ts` (`readExplorerParams`); E2E: `tests/e2e/explorer.spec.ts` (scroll kept after a year change, `sel=` after a tile click).
- **Why:** Every view is reproducible from its URL, and the user asked that changing the year, view, section or level keeps the scroll position (DS-002, 2026-11-30).
- **Source:** build session 2026-11-30 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-011 · Canvas charts read the DESIGN.md tokens on the client and again on a theme change
- **Status:** candidate
- **Use when:** An ECharts chart (canvas) needs token colours, which CSS cannot reach.
- **How:** The server passes the CSS custom property names (e.g. `TOKEN_VAR` in `src/app/(buget)/budget-ui.tsx`), never hex values. The client reads them with `getComputedStyle(document.documentElement)` and reads them again through `watchTheme` (`src/app/theme-toggle.tsx`, a MutationObserver on the `<html>` class, D-022). Label colours on fills come from `readableTextColor` (`src/lib/budget/contrast.ts`, accepts `#RGB` and `#RRGGBB`).
- **Example:** `src/app/(buget)/comparatii/comparison-charts.tsx` (`useChrome`), `src/app/(buget)/explorator/explorer-view.tsx` (`usePalette`).
- **Why:** Tokens only (DESIGN.md), both themes, and the contrast guardrail on canvas labels.
- **Source:** build session 2026-11-30 · confidence medium (two implementations)
- **Confirmed:** 2026-12-01

## PATTERN-012 · A control bar keeps every slot in place: empty slots, and the bold width reserved
- **Status:** candidate
- **Use when:** A bar of controls where a control applies only to some views, or where the current choice is drawn in bold.
- **How:** Lay the bar out in fixed slots (a grid with a `minmax(0,1fr)` slot, or flex items with the same basis). A control that does not apply leaves its slot rendered but empty (no text, nothing to focus), with the same size classes, at the widths where it fits on the same row; where it would need a row of its own, it appears on a new row only when it applies (no empty row). A segmented choice reserves its bold width with an invisible bold copy of its text (`data-text` + `after:content-[attr(data-text)] after:invisible after:h-0 after:font-bold`), so becoming current does not change its width. Check with an E2E test that compares the controls' bounding boxes between the views.
- **Example:** `src/app/(buget)/explorator/filter-bar.tsx` (`FilterBar`, `segment`); `tests/e2e/explorer.spec.ts` ("the filter bar controls keep their place").
- **Why:** The user's live check: controls moved when switching views.
- **Source:** build session 2026-11-30 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-013 · A forged Server Action test reads the form from a no-JavaScript page and has a control request
- **Status:** candidate
- **Use when:** An E2E test proves that a Server Action refuses a role (a user posting an admin form).
- **How:** Read the form's fields from a page opened in a context with `javaScriptEnabled: false` and the authorised session's `storageState`: after hydration React drops the `$ACTION_*` fields, so a form read later gives a request Next.js refuses as "Invalid Server Actions request", whatever the role. Assert that a `$ACTION` field is present. Post the fields from the refused session (multipart, `Origin` header), check nothing changed, then post the same request from the authorised session and check that it did change: without that control the test passes for the wrong reason.
- **Example:** `tests/e2e/annotations.spec.ts` ("pending until approved; shown as text; a user cannot moderate").
- **Why:** The first version of that test passed although its request was refused for its shape, not for the role.
- **Source:** build session 2026-12-01 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-014 · Header links go through HeaderLink, which marks the current section with aria-current="page"
- **Status:** candidate
- **Use when:** Adding a link to the site header (a new screen, an admin link).
- **How:** Add it to `SECTIONS` in `src/app/nav-links.tsx`, or render `<HeaderLink href=…>` for a link outside the nav (as `/admin`). `isCurrent` marks `href` on that path and below it (`/` only on the home page); the current link gets `aria-current="page"`, `bg-brand-primary-fixed-active` and the `brand-gold-fixed` underline. Add the path to the loop in `tests/e2e/headers.spec.ts`, which checks that exactly one link is current.
- **Example:** `src/app/nav-links.tsx`, `src/app/layout.tsx`; `tests/e2e/headers.spec.ts`; contrast in `tests/unit/button-contrast.test.ts`.
- **Why:** The root layout is shared by every page and cannot know the path on the server; one component keeps the style and the ARIA state in one place (user, 2026-12-01, DS-005 mock).
- **Source:** build session 2026-12-01 · confidence medium (one implementation)
- **Confirmed:** 2026-12-01

## PATTERN-015 · A link that must land at a section scrolls in code after navigation, not with a hash
- **Status:** candidate
- **Use when:** A view link (PATTERN-010, `scroll={false}`) should bring the page to one section, just under a sticky bar, and the URL must stay without `#`.
- **How:** A client component with no output listens to clicks (capture) on the page's links to that path and sets a module-level flag; an effect keyed on the URL scrolls once when the flag is set: the top of the element right after the sticky bar, minus the bar's height and the column's `row-gap`. The flag is module state so it survives a remount while the page's Suspense boundary streams. A direct visit does not scroll. Check with an E2E test that the section's heading sits just under the bar and the URL has no `#`.
- **Example:** `src/app/(buget)/audit/scroll-to-reports.tsx`; `tests/e2e/audit.spec.ts` ("a year, „Toți anii” and the back button land at the reports").
- **Why:** The user asked that a year link on /audit lands at the reports, without a hash (2026-12-01).
- **Source:** build session 2026-12-01 · confidence medium (one implementation)

## PATTERN-016 · A page checks its URL before its own Suspense boundary, so notFound() sends a real 404
- **Status:** candidate
- **Use when:** A page whose state is in the URL (PATTERN-004) streams its data and must answer a bad parameter with a 404.
- **How:** No `loading.tsx` above the page. The page `await`s `searchParams`, validates them with the `read*` functions (no database call) and calls `notFound()` before any Suspense; then it renders `<Suspense fallback={<BudgetSkeleton />}><…Body params={…} /></Suspense>`, the body doing the SQL. `generateMetadata` reads the same parameters and returns `{}` for a bad one. Text that does not need the data (h1, method text) can sit outside the Suspense. Check with an E2E `request.get` that the status is 404.
- **Example:** `src/app/(buget)/page.tsx`, `explorator/page.tsx`, `comparatii/page.tsx`, `cautare/page.tsx`, `audit/page.tsx`; `tests/e2e/seo.spec.ts` ("a parameter that is not valid gets a real 404").
- **Why:** With a route-level `loading.tsx` the 200 status is sent before the page runs, so `notFound()` gave a soft 404 (review #4, D-029).
- **Source:** build session 2026-12-01 · confidence medium (one implementation, five pages)
