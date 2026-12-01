# Decisions — proiect_web1

<!-- graffino-agentic:begin v1 -->
> Constraints the code must obey. Status: `approved` (obey) · `proposed` (do not
> build on it) · `superseded-by <ID>` (kept to explain old code).
> Adding or changing an entry needs the user's OK (AGENTS.md → The gate).
<!-- graffino-agentic:end -->

## Index
- D-001 · Local branching and approval gate for commits
- D-002 · Full technology stack and architecture
- D-003 · Exact numeric representation for monetary values
- D-004 · Reconciliation tolerance and publication gate
- D-006 · Session-based authentication via HTTP-only cookies and bcrypt password hashing
- D-007 · Monetary amounts stored as BIGINT in bani
- D-008 · Structure of locality_stats
- D-009 · Year-dependent taxonomy mapping with explainable notes
- D-010 · Automatic signals at subchapter level, on payments
- D-011 · Execution rates, balance and inflation adjustment
- D-013 · Password reset by the administrator only
- D-014 · Export in CSV only
- D-015 · Hosting: Vercel Hobby, Neon Free and Vercel Blob
- D-016 · Original files behind FileStorageService: filesystem locally, Vercel Blob in production
- D-017 · Authentication details
- D-018 · Taxonomy exceptions, reconciliation explanation types and publication rules
- D-019 · Year-over-year comparison base, new lines and the dashboard's totals
- D-020 · Population: Census 2021 for every published year until annual INS data
- D-021 · Explorer treemap area, CSV export format and search scope
- D-022 · Light theme by default, toggle in the header, choice in a cookie
- D-023 · Official names in capitals are displayed in sentence case
- D-024 · Upload limits and the two-step upload with saved column layouts
- D-025 · Annotations on an explorer node, moderated before they are public
- D-026 · /audit: year focus, originals served by year and kind, import stores the originals
- D-027 · Scope cuts for the course submission
- D-028 · CSV of search results and of comparisons
- D-029 · Page metadata and indexing
- D-030 · Upload step 2, CSV reading and session clean-up at login

---

## D-001 · Local branching and approval gate for commits
- **Status:** approved
- **Date:** 2026-11-08
- **Rule:** All work must be developed on local branches (`feat/*`, `fix/*`, `chore/*`) and merged locally to `main` with user confirmation. Never push to remote without explicit user command.
- **Why:** Maintains control over code state, avoids pushing incomplete coursework, and maintains clean history.
- **Rejected:** Committing directly to `main` (risks broken code on primary branch).
- **Evidence:** AGENTS.md:58
- **Source:** user · confidence high
- **Owner note:** Setup rule for repository workflow.
- **Confirmed:** 2026-12-01

## D-002 · Full technology stack and architecture
- **Status:** approved
- **Date:** 2026-11-19
- **Rule:** The application must be built using Node.js + TypeScript with Next.js (App Router, Server Actions, Route Handlers), styled with Tailwind CSS strictly adhering to design tokens in `docs/design/DESIGN.md`, backed by PostgreSQL 16 via `pg` / Drizzle ORM (locally in Docker; in production on Neon, D-015), with the interactive Treemap (DS-002) rendered via Apache ECharts, and tested using Vitest and Playwright.
- **Why:** Guarantees end-to-end type safety, reliable containerized database setup, server-side Excel parsing, robust native SQL window functions for YoY comparisons, and rapid test execution.
- **Rejected:** Separate backend services / microservices (unnecessary complexity for coursework), client-side only aggregation, or non-relational database.
- **Evidence:** docs/SCOPE.md#L45-L53, docs/agents/OPEN-QUESTIONS.md#L16-L23; production database changed by the user, 2026-11-29 (D-015); charts on DS-001/DS-004 as tables with CSS bars until ECharts is added, user approval 2026-11-30 (plan "Data API, DS-001 and DS-004")
- **Source:** user · confidence high
- **Owner note:** DS-001 and DS-004 may use tables with CSS bars (widths from the SQL percentages, DESIGN.md tokens) until they are redrawn with charts. ECharts is installed since 2026-11-30 (`echarts` 6.0.0, pinned) for the DS-002 treemap (plan "Explorer and search"). DS-004 has the ECharts line chart of payments by domain and the 100% stacked bars Funcționare vs Investiții since 2026-11-30 (plan "Polish after the live check"); the tables stay below them as the accessible version.
- **Confirmed:** 2026-12-01

## D-003 · Exact numeric representation for monetary values
- **Status:** approved
- **Date:** 2026-11-19
- **Rule:** All financial and budgetary amounts must be stored and processed as exact numeric types (`BIGINT` in bani, where 1 leu = 100 bani, or `NUMERIC(15, 2)`). Floating-point data types (`FLOAT`, `REAL`, `DOUBLE PRECISION`) are strictly forbidden.
- **Why:** Floating-point representations introduce precision rounding errors in SQL aggregations and reconciliation calculations.
- **Rejected:** Storing amounts as floating-point numbers or raw unstructured strings.
- **Evidence:** docs/brief.md#L26, docs/SCOPE.md#L50-L51
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-004 · Reconciliation tolerance and publication gate
- **Status:** approved
- **Date:** 2026-11-19
- **Rule:** The reconciliation engine reports exact differences to the ban (`exact_match` for 0.00 RON) and allows a maximum rounding tolerance of ±1.00 RON (`rounded_match`). Any difference exceeding ±1.00 RON receives status `discrepancy_detected` and strictly blocks dataset publication until an administrator provides a mandatory explanatory justification of at least 20 characters stored for audit.
- **Why:** Accommodates legitimate minor rounding differences in source PDF documents and Treasury conversions while enforcing strict audit accountability for genuine accounting discrepancies.
- **Rejected:** Zero tolerance without explanation capability (would block valid data with minor rounding artifacts) or automatic publishing without audit notes.
- **Evidence:** docs/brief.md#L29-L31, docs/SCOPE.md#L67-L77
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## D-006 · Session-based authentication via HTTP-only cookies and bcrypt password hashing
- **Status:** approved
- **Date:** 2026-11-19
- **Rule:** User and administrator authentication must be implemented locally using email and password hashed with `bcryptjs`, maintaining session tokens in secure, `HTTP-only`, `SameSite=Lax` cookies verified on the server, without third-party OAuth providers.
- **Why:** Guarantees zero external network dependencies, privacy, and full control over authentication and role-based access for local academic execution.
- **Rejected:** Third-party OAuth providers (Google, GitHub) or insecure localStorage-based JWT storage.
- **Evidence:** docs/SCOPE.md#L55-L65, docs/brief.md#L21
- **Source:** user · confidence high
- **Confirmed:** 2026-11-25

## D-007 · Monetary amounts stored as BIGINT in bani
- **Status:** approved
- **Date:** 2026-11-25
- **Rule:** Every monetary amount is stored in PostgreSQL as `BIGINT` in bani (1 leu = 100 bani) and handled in TypeScript as `bigint` (or an integer value in bani that is never a fraction). Converting to lei happens only for display. `NUMERIC(15, 2)` is not used. This narrows D-003, which still applies (no floating-point types).
- **Why:** One exact representation for the schema, the parser and reconciliation. The source files hold whole lei, so the import is an integer multiplication by 100, and the ±1.00 RON tolerance in D-004 becomes an integer comparison (≤ 100 bani).
- **Rejected:** `NUMERIC(15, 2)` (returned as strings by `pg`, which requires decimal parsing in JavaScript).
- **Evidence:** user choice in session 2026-11-25; data/raw/*.xlsx contain only whole-lei integer values
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-008 · Structure of locality_stats
- **Status:** approved
- **Date:** 2026-11-25
- **Rule:** Table `locality_stats`: `year SMALLINT PRIMARY KEY`, `population INTEGER NULL CHECK (population > 0)`, `population_source TEXT NULL`, `cpi_index NUMERIC(7,3) NULL`, `cpi_source TEXT NULL`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`, with `CHECK (population IS NULL OR population_source IS NOT NULL)` and `CHECK (cpi_index IS NULL OR cpi_source IS NOT NULL)`. No seed and no estimated values: the table stays empty until the user enters INS Tempo Online data. CPI is not money, so D-007 does not apply; D-003 (no floats) does.
- **Why:** Population is a must requirement (per capita); every value must carry its source.
- **Rejected:** Seeding estimated values (no invented data).
- **Evidence:** docs/SCOPE.md §2.1, docs/agents/OPEN-QUESTIONS.md#Q-002, user decision 2026-11-25
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-009 · Year-dependent taxonomy mapping with explainable notes
- **Status:** approved
- **Date:** 2026-11-25
- **Rule:** Two tables.
  - `budget_categories`: `id SERIAL PRIMARY KEY`, `axis TEXT NOT NULL CHECK (axis IN ('section','domain','revenue_source'))`, `key TEXT NOT NULL`, `label TEXT NOT NULL`, `UNIQUE (axis, key)`, `UNIQUE (id, axis)`.
  - `budget_taxonomy_mapping`: `id SERIAL PRIMARY KEY`, `axis TEXT NOT NULL` (same CHECK), `code_prefix TEXT NOT NULL CHECK (code_prefix ~ '^\d{2}(\.\d{2})*$')`, `category_id INTEGER NOT NULL`, `valid_from_year SMALLINT NULL`, `valid_to_year SMALLINT NULL`, `note TEXT NULL` (explanation shown to the user, e.g. "in 2022, X was reported under Y"), `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`; `FOREIGN KEY (category_id, axis) REFERENCES budget_categories (id, axis)` so a mapping cannot point to a category of another axis; `UNIQUE NULLS NOT DISTINCT (axis, code_prefix, valid_from_year)`; `CHECK (valid_from_year IS NULL OR valid_to_year IS NULL OR valid_from_year <= valid_to_year)`.
  - Matching for a line of year Y: rows of the axis whose range contains Y (NULL = open-ended); the longest `code_prefix` wins; no match → `necategorisit`. `section` matches the economic titlu, `domain` the functional code, `revenue_source` the full functional code of the revenue line (by prefix, so subchapter prefixes such as `42.02.88` win over `42.02`).
- **Why:** The P09 twist requires a mapping that changes over the years and can be explained to the user.
- **Rejected:** Free-text categories on the mapping row (no single list to edit or label); a mapping without year validity.
- **Evidence:** docs/SCOPE.md §2.2, user decision 2026-11-25; revenue matching on the full functional code confirmed by the user 2026-11-29 (plan "Taxonomy seed and the publication route")
- **Source:** user · confidence high
- **Owner note:** Overlapping year ranges for the same axis and prefix are not blocked by the unique key; the code that writes mappings must reject them (an exclusion constraint would need the `btree_gist` extension).
- **Confirmed:** 2026-12-01

## D-010 · Automatic signals at subchapter level, on payments
- **Status:** approved
- **Date:** 2026-11-26
- **Rule:** Automatic signals (CONTEXT.md, „Semnal automat”) are computed per functional subchapter (`capitol.subcapitol`; a chapter without subchapters counts as its own subchapter) on `plati_efectuate`. Year-on-year variation: above +30% is a warning, above +50% is major, shown with the percentage and the difference in lei. 2024 is compared with 2022 and labelled „față de 2022” (2023 is missing). Low execution: subchapters with credite bugetare definitive > 0 and an execution rate (D-011) of 0% or below 10%.
- **Why:** Investments are only identifiable at subchapter level (no project ids in the files); payments are the money actually spent.
- **Rejected:** Signals per project (no project data), on credite definitive, or silently comparing 2024 with an estimated 2023.
- **Evidence:** user answers 2026-11-26; docs/SCOPE.md §2.3; README.md §2
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## D-011 · Execution rates, balance and inflation adjustment
- **Status:** approved
- **Date:** 2026-11-26
- **Rule:**
  - Expense execution rate = `plati_efectuate / credite_bugetare_definitive`.
  - Revenue execution rate = `incasari_realizate / prevederi_definitive`.
  - Balance KPI = `incasari_realizate − plati_efectuate` for the year, labelled exactly „Sold (încasări − plăți)”. No „acoperit din excedent” or other claim that the files cannot support.
  - Inflation adjustment uses the annual average CPI and expresses every amount in 2025 prices. The CPI values are entered by the user from INS (Q-002); without them the adjusted view is not shown.
  - All computed in SQL on BIGINT bani (D-007); rounding only for display.
- **Why:** One definition per indicator, computable from the official files alone.
- **Rejected:** Balance including the previous years' surplus (not in the files); estimated CPI values.
- **Evidence:** user answers 2026-11-26; CONTEXT.md („Rată de execuție”); D-008
- **Source:** user · confidence high
- **Owner note:** Bringing 2022 and 2024 to 2025 prices needs the annual indices of every later year, 2023 included; `locality_stats` can hold a 2023 row with CPI only. The exact INS series is part of Q-002. A display ratio of two amounts that SQL already returns (e.g. the DS-001 hero „de 7,1 ori”) may be computed on the page with exact bigint arithmetic, without a contract change (user approval 2026-11-30).
- **Confirmed:** 2026-12-01

## D-013 · Password reset by the administrator only
- **Status:** approved
- **Date:** 2026-11-26
- **Rule:** There is no self-service „Ai uitat parola?”. The administrator resets a user's password from `/admin`.
- **Why:** Self-service reset needs email delivery, and SMTP is out of scope (SCOPE.md §7).
- **Rejected:** Email reset links.
- **Evidence:** user answers 2026-11-26; D-006
- **Source:** user · confidence high
- **Confirmed:** 2026-11-26

## D-014 · Export in CSV only
- **Status:** approved
- **Date:** 2026-11-26
- **Rule:** Data export is CSV only, in the format of Q-004 (the current selection). No JSON export.
- **Why:** The project sheet asks for CSV export of any selection; one format to build and test.
- **Rejected:** JSON export (DS-001, DS-003 mocks).
- **Evidence:** user answers 2026-11-26; docs/brief.md; Q-004
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-015 · Hosting: Vercel Hobby, Neon Free and Vercel Blob
- **Status:** approved
- **Date:** 2026-11-29
- **Rule:** The live application runs on Vercel Hobby (HTTPS on `*.vercel.app`, deployed from GitHub). The production database is PostgreSQL 16 on Neon Free, reached through Neon's pooled connection string with a small `pg` pool. Original files are stored in a private Vercel Blob store (D-016). Locally, PostgreSQL 16 stays in Docker (D-002).
- **Why:** The brief requires the data on a live HTTPS URL; this option needs no server to run and is native to Next.js.
- **Rejected:** Render Free + Neon + Cloudflare R2 (30–60 s cold starts, card needed for R2); Oracle Cloud Always Free VM with docker compose (server operations, capacity and card at signup).
- **Evidence:** plan "Next.js scaffold, login with three roles, live deploy", user choice A, 2026-11-29; live deploy verified by the user 2026-11-29: https://proiect-web1.vercel.app (region fra1) — / lists the 6 imports, /admin redirects a visitor to /login, the admin sees "Utilizatori", a user gets 404; 2026-11-29: the 3 years (6 imports, all `exact_match`) published on live by the user from /admin, after migration 0005 and `db:seed-taxonomy` on Neon (PR #6)
- **Source:** user · confidence high
- **Owner note:** Free-tier limits (Vercel 4.5 MB request body, Neon 0.5 GB, idle suspend) were known up to mid-2026; check them at signup.
- **Confirmed:** 2026-12-01

## D-016 · Original files behind FileStorageService: filesystem locally, Vercel Blob in production
- **Status:** approved
- **Date:** 2026-11-29
- **Rule:** Original budget files (`.xlsx`, `.pdf`) uploaded for audit are accessed only through a `FileStorageService` interface. Local development and tests use the filesystem implementation (`uploads/original_files/`); production uses a private Vercel Blob store. Files are served only through `/audit`, never as public bucket URLs. Supersedes D-005.
- **Why:** Vercel has no persistent local disk (D-015); the abstraction D-005 already required now gets its second implementation.
- **Rejected:** A public Blob store with direct URLs (bypasses `/audit`); storing files in PostgreSQL as BLOBs.
- **Evidence:** user approval 2026-11-29; D-005; D-015
- **Source:** user · confidence high
- **Owner note:** The interface and both implementations are in `src/server/file-storage.ts` since 2026-11-30 (plan "Upload with mapping assistant", `@vercel/blob` pinned); the Blob implementation is chosen when `BLOB_READ_WRITE_TOKEN` is set, or when only `BLOB_STORE_ID` is set (a store connected on Vercel; `@vercel/blob` 2.9.0 then authenticates with the request's Vercel OIDC token; user, 2026-12-01). `/audit` serves the files since 2026-12-01 (D-026, `src/app/(buget)/audit/[an]/[tip]/route.ts`).
- **Confirmed:** 2026-12-01

## D-017 · Authentication details
- **Status:** approved
- **Date:** 2026-11-29
- **Rule:** Narrows D-006. Registration asks for name, email and password. The password has at least 8 characters and at most 72 bytes in UTF-8 (bcrypt's limit; a longer one is refused, never cut). Email is stored in lowercase and is unique. The name has at most 100 characters and the email at most 254 (RFC 5321), checked on the server and by database constraints. At login, a password longer than 72 bytes is refused (never cut). A session is a random 32-byte token in the cookie; the database stores only its sha256 in `sessions`, with a fixed expiry 7 days after login. Logout deletes the session. The admin types the new password when resetting (D-013), and the reset deletes all of that user's sessions. Roles are `user` and `admin`; a visitor has no session. Every protected page and every Server Action checks the role on the server itself.
- **Why:** Sessions must be revocable for logout and admin reset; answers given by the user in the plan session.
- **Rejected:** Signed stateless tokens (cannot be revoked); a generated temporary password on reset; Auth.js / Lucia (extra dependency).
- **Evidence:** user answers 2026-11-29; D-006; D-013; docs/design/mocks/06-auth.html (min 8 characters); length limits and the login 72-byte rule from the security review of PR #4, values chosen by the user 2026-11-29
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-018 · Taxonomy exceptions, reconciliation explanation types and publication rules
- **Status:** approved
- **Date:** 2026-11-29
- **Rule:**
  - Revenue sources (narrows SCOPE §2.2): `11.02` goes to „Sume de la bugetul de stat”, not to the 03.02–18.02 range. `39.02` (venituri din valorificarea unor bunuri) goes to „Taxe și venituri proprii locale”. `37.02` (transfers between sections) stays `necategorisit`.
  - Every reconciliation check with a non-zero difference gets one possible-explanation type, set by the reconciliation at import (never by the client). With diff = reported − computed and the children = the lines summed into the computed total, the first rule that matches wins: `rounding` (|diff| ≤ 1.00 RON), `duplicated_total_row` (diff < 0 and −diff equals the amount of one child), `negative_amount` (a child has a negative amount in that column), `missing_subchapter` (diff > 0), `unexplained` (anything else). An exact check has no type.
  - The publication justification is at most 2000 characters (D-004 keeps the minimum of 20, after trimming).
  - Publishing a batch moves the batch published before for the same kind and fiscal year back to `reconciled`, in the same transaction.
- **Why:** Answers given by the user to the assumptions of the plan; Q-009 asks for an explanation type on every difference; one published batch per kind and year.
- **Rejected:** 11.02 under local taxes (the explicit state-budget list wins); refusing to publish while another batch of the year is published.
- **Evidence:** user answers 2026-11-29, plan "Taxonomy seed and the publication route"; Q-009; D-004; D-009
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## D-019 · Year-over-year comparison base, new lines and the dashboard's totals
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** Narrows D-010 and D-011.
  - A year is compared with the previous **published** year (2024 with 2022, labelled „față de 2022”). A key (subchapter, category, chapter) missing in a year counts as 0 for that year; it is never compared with an older year.
  - Previous value 0 and current value > 0: the signal is „nou față de <an>”, with the difference in lei only, no percentage and no level (warning/major).
  - „Buget aprobat” is `credite_bugetare_definitive`. Total încasări includes `37.02` (transfers between sections), as the file total does.
  - The default year is the latest year with both a published expense batch and a published revenue batch.
  - The data API sends amounts as strings of bani and rates and variations as integers in basis points (or null).
- **Why:** 70.02.07 (2025) and 65.02.11 (2024) have no previous value; 2023 is missing (SCOPE §2.1); amounts stay exact in JSON (D-007).
- **Rejected:** comparing a key with the last year it appeared (silently skips a year); a percentage from 0.
- **Evidence:** user answers and approval 2026-11-30, plan "Data API, DS-001 and DS-004"; D-010; D-011
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-020 · Population: Census 2021 for every published year until annual INS data
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** Narrows D-008. The population of every published year (2022, 2024, 2025) is 4529, the resident population of Comuna Șura Mare at Census 2021 (INS, table 1.5.2, as of 1 December 2021; `data/raw/Tabel-1.05_1.05.2_actualizat.xls`, DATA.md §1). `population_source` is „populația rezidentă la Recensământul 2021 (INS, tabelul 1.5.2)” and is shown in full wherever a per-capita value is shown (DS-001, DS-004). The seed (`npm run db:seed-population`) only fills an empty population and never overwrites one; annual INS data, when entered, replaces it year by year. CPI stays open (Q-002); the inflation adjustment stays hidden.
- **Why:** An official, dated value with its source, instead of no per-capita view; it is not an estimate.
- **Rejected:** Waiting for annual INS population data before showing per capita; an interpolated value per year.
- **Evidence:** user decision 2026-11-30; INS file checked 2026-11-30 (sheet „tab 1.5.2”, row ȘURA MARE → 4529, SHA-256 afd59cb1…); D-008; Q-002
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-021 · Explorer treemap area, CSV export format and search scope
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** Narrows D-014 and Q-004.
  - Explorer (DS-002): the treemap area is `plati_efectuate`; lines with 0 or negative payments appear only in the table under the treemap.
  - CSV export: one row per detail line under the explorer's current node, with the Q-004 columns; UTF-8 with BOM, then a first line `sep=;`, separator `;`, CRLF; amounts as whole lei without decimals (`1234`; a non-whole amount is an error, never rounded); the execution rate as a whole percent, rounded half away from zero (`82`); an ASCII header (`Suma Aprobata`, `Suma Executata`, `Procent Executie`), because Excel ignores the BOM after `sep=;` (the line names of the six files are ASCII); a code with no dot or one dot (`55.02`, `20.30`, `01`) or shaped like a date (day ≤ 31 . month 1–12 . 2 or 4 digits, e.g. `20.01.30`) written as `="<code>"` so Excel keeps it as text, other codes unchanged; file name `buget-sura-mare-<an>-<view>-<cod>.csv`; the `Denumire` column transliterated to ASCII (ș ş → s, ț ţ → t, ă â → a, î → i, upper case too; the database, the API and the screens keep the diacritics). No decimal separator anywhere, so the file opens in columns in Excel in any language.
  - Search (DS-003): the names of functional-block expense lines and of revenue lines, at every level, in every published year (the mixed block is excluded); the query has 3 to 100 characters and ignores case and diacritics; at most 50 results per year, with the total count.
- **Why:** Answers given by the user to the plan "Explorer and search"; mixed-block names repeat under every chapter. CSV changed 2026-11-30 (plan "Polish after the live check"): with `;` and a decimal comma, Excel in English put everything in column A and split the amounts. Then, in the same plan: the BOM was ignored after `sep=;` (garbled header) and `55.02` became a number; ASCII header and `="<code>"` approved by the user after checking both files in Excel. Date-shaped codes added after the code review of PR #12 (Excel with Romanian settings would read `20.01.30` as a date), approved by the user. Names transliterated in the CSV approved by the user 2026-11-30 (plan "Upload with mapping assistant"): an uploaded file may have names with diacritics, which Excel would garble after `sep=;` (Q-008).
- **Rejected:** treemap area by credite definitive; CSV of the visible children only; `,` separator with decimal point; `;` with a decimal comma and no `sep=` line (works only in Excel with Romanian settings); a tab-separated UTF-16 file (not CSV, D-014).
- **Evidence:** user answers and approval 2026-11-30, plan "Explorer and search"; CSV format: user's check on Excel (Windows, English) and approval 2026-11-30, plan "Polish after the live check"; Q-004; D-014
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-022 · Light theme by default, toggle in the header, choice in a cookie
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** The site is light by default, whatever the system setting. A button in the header („Temă întunecată” / „Temă luminoasă”, only the icon at 360 px) switches between light and dark. The choice is stored in a `tema` cookie (`light` or `dark`, 1 year, `Path=/`, `SameSite=Lax`, not HttpOnly, no personal data). The root layout reads the cookie on the server and renders `<html class="dark">` only for `dark`, so the first HTML already has the right theme (no flash). Dark tokens apply under `html.dark`; any other or missing value is light.
- **Why:** The user's request after the live check; the mocks have a visible theme toggle.
- **Rejected:** following the system setting; an inline script in `<head>` (the cookie read on the server is enough); `localStorage` (the server cannot read it, so the first paint could flash).
- **Evidence:** user approval 2026-11-30, plan "Polish after the live check"; docs/design/mocks/01-dashboard.html (theme button)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-023 · Official names in capitals are displayed in sentence case
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** A line name from the official files with no lowercase letter is shown on every screen in sentence case: the first letter capital, the rest lowercase, except Roman numerals (`TITLUL XV` → `Titlul XV`), the acronyms TVA, UE, FEN and PNRR, and code prefixes and numbers (`A1.2`, `C1.`, `A.`, `2014-2020`). A name made of a prefix word and a Roman numeral followed by capitals (`Titlul XII PROIECTE … PNRR`) keeps the prefix and shows the rest the same way (`Titlul XII proiecte … PNRR`). Any other name with a lowercase letter is shown as it is. Display only (`displayName`, `src/lib/budget/display-name.ts`): the database, the API (C-004, C-006), the CSV (D-021) and the search matching keep the names from the files. The length never changes, so the search highlight lines up.
- **Why:** The user's live check: names in capitals are hard to read next to the mixed-case names. Extended by the user after the code review of PR #13 (2026-11-30): prefixed names (`Titlul XII`, `Titlul XIII`, `Titlul XXI`) and PNRR.
- **Rejected:** only the first letter capital with no exceptions (`Titlul viii`, `din tva`).
- **Evidence:** user approval 2026-11-30, plan "Polish after the second live check"; extension requested by the user 2026-11-30 (PR #13); `tests/unit/display-name.test.ts`
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-024 · Upload limits and the two-step upload with saved column layouts
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** Answers Q-008.
  - Limits, checked by the parser for every file (upload and `db:import`): file at most 2 MB; an XLSX must start with the ZIP signature `PK\x03\x04` (anything else is refused before SheetJS reads it); a CSV must be valid UTF-8 (Q-005); the sheet's declared range (`!fullref`, else `!ref`) at most 5000 rows and 30 columns, checked before the cells are turned into rows; only the layout's columns are read; at most 5000 parsed lines before reconciliation.
  - Upload in /admin in two steps. Step 1: file, kind and fiscal year (2000–2100); the server checks the limits and stores the original through `FileStorageService` (D-016) under `original_files/<sha256>.<xlsx|csv>`, then shows the first rows. Step 2: one column per code level, the name and each amount (the `ColumnLayout` of the parser), pre-filled from a saved layout; the server reads the stored file again by its sha256, checks the limits again, parses, reconciles and imports with status `reconciled`. Publication stays the D-004 gate.
  - Layouts are saved by a unique name (1–100 characters) in `column_layouts` and reused; a name already used is refused, a saved layout is never overwritten.
- **Why:** The parser built the whole declared range (a 15.8 KB XLSX cost 22 s and 356 MB in the review of PR #1); the project sheet asks for a mapping assistant whose mapping is saved and reused. Values chosen by the user; the six real files are at most 64 KB, 606 rows and 16 columns.
- **Rejected:** a one-step form with column letters (no preview); keeping the upload in a session between the steps; looser (4 MB) or tighter (1 MB) limits.
- **Evidence:** user answers 2026-11-30, plan "Upload with mapping assistant"; Q-008; D-016
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-025 · Annotations on an explorer node, moderated before they are public
- **Status:** approved
- **Date:** 2026-11-30
- **Rule:** A logged-in user (role `user` or `admin`) adds an annotation (CONTEXT.md, „Adnotare”) on the node selected in the DS-002 panel: fiscal year + view + the node's own `domeniu`/`cod`/`titlu`, and `articol` (e.g. `20.01`) for an article of the economic view (PATTERN-004, no database ids); it is shown only on that node in that year. One text of 10 to 1000 characters after trimming, checked on the server and by a database constraint; no type field. It starts `pending`; an admin approves or rejects it once in /admin. Only `approved` annotations are public, shown with the account name as registered and the date; a rejected one stays stored and is never shown. Text is rendered as text only (React escaping, never raw HTML).
- **Why:** The project sheet's annotations with moderation; answers given by the user to the plan.
- **Rejected:** anonymous public cards; one annotation shown on the same code in every year.
- **Evidence:** user answers 2026-11-30, plan "Upload with mapping assistant"; docs/brief.md; docs/SCOPE.md §4; docs/design/mocks/02-explorator.html, 07-admin.html; `articol` added by the user 2026-12-01 (an article tile cannot be named by domeniu/cod/titlu alone)
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-026 · /audit: year focus, originals served by year and kind, import stores the originals
- **Status:** approved
- **Date:** 2026-12-01
- **Rule:** Narrows D-016.
  - `/audit` is public. Without `?an=` it shows every published year; `?an=<year>` focuses that year on the same page and the other published years stay visible as links. A year with no published batch shows „Anul <an> nu este publicat” and the published years.
  - The originals are served at `/audit/<an>/<cheltuieli|venituri>` (no database ids, PATTERN-004), only for the **published** batch of that kind and year, read through `FileStorageService` by the batch's sha256 (`original_files/<sha256>.<xlsx|csv>`, D-024), with the format of `source_filename`, as stored (an XLSX as XLSX, a CSV upload as its original CSV), as an attachment named `source_filename`. Anything else (unpublished, unknown year or kind, file missing from storage) is a 404.
  - Locally, `npm run db:import` also stores every file through `FileStorageService`, and never creates a second batch for a file already imported (skipped by sha256). On live it is not re-run: the user re-uploads the six files through `/admin`, whose step 1 stores the original under the same sha256 even when the file is already imported.
  - No JSON and no „Open Data” label: the source has no open licence (DATA.md §1). The CSV link is C-005 for the whole year.
- **Why:** The page and the download route of D-016; the six published batches were imported with `db:import`, which did not store the originals, and live Blob uses OIDC (no `BLOB_READ_WRITE_TOKEN` for a local run).
- **Rejected:** links by batch id; re-running `db:import` on live (no token, risk of duplicate batches); serving only XLSX (a published CSV upload offers its original CSV).
- **Evidence:** user approval 2026-12-01, plan "Cycle 7: /audit"; D-016; D-024; DATA.md §1
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-027 · Scope cuts for the course submission
- **Status:** approved
- **Date:** 2026-12-01
- **Rule:** Not built, and not planned for the submission: „Mod Cetățean / Analitic” (D-012); the taxonomy mapping editor in `/admin` (mappings stay seed-only, `npm run db:seed-taxonomy`); the `locality_stats` editor (population from `npm run db:seed-population`, D-020); PNG/SVG export of the charts; a reject state („Respinge fișierul”) for an import batch. Supersedes D-012.
- **Why:** Time; P09 does not require them; the CSV exports (C-005, C-007, C-008) cover reuse of the data.
- **Rejected:** Building them in a last cycle before the submission.
- **Evidence:** user decision 2026-12-01, plan "Cycle 8: fixes from the full-project review" (review items #2 and #14)
- **Source:** user · confidence high
- **Owner note:** With no code that writes mappings, D-009's owner note (reject overlapping year ranges) has nothing to apply to until an editor is built.
- **Confirmed:** 2026-12-01

## D-028 · CSV of search results and of comparisons
- **Status:** approved
- **Date:** 2026-12-01
- **Rule:** Narrows D-014 and D-021; every D-021 format rule applies (UTF-8 with BOM, a first line `sep=;`, `;`, CRLF, whole lei, whole percent rounded half away from zero, ASCII header and names, codes as `="<code>"` when Excel would change them).
  - Search (C-007): every match of the query in every published year (no 50 cap), newest year first, in the page's order; header `An;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie;Tip`, `Titlu Economic` empty, `Tip` `Cheltuieli` or `Venituri`; for a revenue line the amounts are prevederi definitive and încasări realizate. File `buget-sura-mare-cautare-<q>.csv`, `<q>` in ASCII lower case with every other character as `-`.
  - Comparisons (C-008): one row per category and published year, every category of the axis (also those with 0 in every year), then one `Total` row per year; header `An;Axa;Cod;Categorie;Suma Aprobata;Suma Executata;Procent Executie;Variatie Procent`; the variation against the previous published year (D-019), empty for the first year and for a value new against a 0. Always in lei nominali (no per-capita CSV; the button reads „Export CSV (lei)” on the per-capita view). File `buget-sura-mare-comparatii-<axa>.csv`.
- **Why:** P09 asks for a CSV of any selection; review item #1. Per-capita values are not whole lei, and D-021 never rounds an amount.
- **Rejected:** only the ≤ 50 results shown per year; the D-021 header without a type column (an expense and a revenue line could not be told apart); a per-capita CSV rounded to whole lei.
- **Evidence:** user answers 2026-12-01, plan "Cycle 8: fixes from the full-project review"; D-014; D-021
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-029 · Page metadata and indexing
- **Status:** approved
- **Date:** 2026-12-01
- **Rule:**
  - Every page has its own title (template `%s · Explorator de buget local Șura Mare`) and description built from its year, view, node, axis or query; Open Graph title, description, URL, locale `ro_RO` and site name, no image.
  - The site URL (`metadataBase`, canonical, sitemap) is `https://<VERCEL_PROJECT_PRODUCTION_URL>` on Vercel, else `http://localhost:3000`.
  - Canonical: the page's PATTERN-004 URL without `sel` and without `an` when it is the default year (D-019).
  - `noindex`: a year that is not published (`/`, `/explorator`, `/audit` with `?an=`), `/login`, `/register`, `/admin`. `robots.txt` disallows `/api/`, `/admin`, `/login`, `/register`; `sitemap.xml` lists `/`, `/explorator`, `/comparatii`, `/audit` and their `?an=` for every published year other than the default.
  - A parameter that is not valid gets a real 404 (checked before any streaming boundary). A Romanian 404 page.
- **Why:** Review items #3, #4, #10–#12, #25, #27: the same title on every page, soft 404s, duplicate URLs.
- **Rejected:** a site URL in a new environment variable (Vercel sets one); noindex on `/cautare` (not decided in this cycle).
- **Evidence:** user approval 2026-12-01, plan "Cycle 8: fixes from the full-project review"; PATTERN-004; D-019; D-026
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01

## D-030 · Upload step 2, CSV reading and session clean-up at login
- **Status:** approved
- **Date:** 2026-12-01
- **Rule:** Narrows D-024 and D-017.
  - Step 2 of the upload takes the format from the stored original (`original_files/<sha256>.xlsx` or `.csv`), never from the form; the file name from the form must end in that format's extension, else it is refused.
  - A `.csv` is read only as RFC 4180 CSV (quotes, `""`, CRLF or LF, a BOM ignored), never by format detection; the separator is the most frequent of `,` `;` and tab in the first line; the D-024 row and column limits are checked while reading.
  - At login the server deletes every expired session and the session of the cookie already in that browser, then creates the new one. Other valid sessions of the same account stay.
- **Why:** Review items #17, #18, #20: a hidden field could give a published original a name its download route cannot serve; SheetJS guesses HTML, SYLK, DIF or PRN from text; expired sessions were never deleted.
- **Rejected:** a table of pending uploads between the steps (D-024 rejected keeping the upload between steps); refusing only known non-CSV starts (a blocklist); deleting every session of the account at login (would log out other devices).
- **Evidence:** user answers 2026-12-01, plan "Cycle 8: fixes from the full-project review"; D-017; D-024
- **Source:** user · confidence high
- **Confirmed:** 2026-12-01
