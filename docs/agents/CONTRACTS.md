# Contracts — proiect_web1

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index
- C-001 · GET /api/sinteza — yearly summary for DS-001 · provided
- C-002 · GET /api/semnale — automatic signals (D-010, D-019) · provided
- C-003 · GET /api/comparatii — year-over-year comparison by axis · provided
- C-004 · GET /api/explorator — one level of the explorer (DS-002, Q-006) · provided
- C-005 · GET /api/explorator/csv — CSV of the explorer's current node (Q-004, D-021) · provided
- C-006 · GET /api/cautare — line-name search per published year (DS-003, D-021) · provided
- C-007 · GET /api/cautare/csv — CSV of the search results (D-028) · provided
- C-008 · GET /api/comparatii/csv — CSV of the comparison by axis (D-028) · provided

---

## Provided

### C-001 · GET /api/sinteza — yearly summary for DS-001
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** `src/app/(buget)/page.tsx` (DS-001), `src/app/(buget)/comparatii/page.tsx` (DS-004) call the same functions in `src/db/budget-queries.ts`; outside clients use the HTTP route.
- **Interface:** `GET /api/sinteza?an=<year>` (`an` optional, default per D-019). 200: `{ an, aniPublicati, kpi: { bugetAprobat, plati, platiPeSectiune, incasari, incasariPeSursa, sold, rataExecutieCheltuieli, rataExecutieVenituri }, perLocuitor, domenii[], investitii[] }`. Amounts are strings of bani, rates integers in basis points or null (D-019). `perLocuitor` is null when `locality_stats` has no population for the year. Published batches only. 400 `{ error: "parametru_invalid", parametru: "an" }`; 404 `{ error: "an_nepublicat" }`. Full shape: `docs/API.md`.
- **Evidence:** `src/app/api/sinteza/route.ts`, `src/db/budget-queries.ts` (`getSummary`), `tests/integration/budget-queries.test.ts`, `tests/e2e/budget.spec.ts`; plan approved 2026-11-30
- **Confirmed:** 2026-11-30

### C-002 · GET /api/semnale — automatic signals (D-010, D-019)
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** `src/app/(buget)/page.tsx` (DS-001), `src/app/(buget)/comparatii/page.tsx` (DS-004) call the same functions in `src/db/budget-queries.ts`; outside clients use the HTTP route.
- **Interface:** `GET /api/semnale?an=<year>`. 200: `{ an, fataDeAn, variatii[], executieScazuta[] }`. `variatii[]`: `{ cod, denumire, nivel: "atentie"|"majora"|"nou", platiAnterior, plati, diferenta, variatie }` (variatie null for `nou`). `executieScazuta[]`: `{ cod, denumire, nivel: "zero"|"sub10", credite, plati, rataExecutie }`. Same errors as C-001. Full shape: `docs/API.md`.
- **Evidence:** `src/app/api/semnale/route.ts`, `src/db/budget-queries.ts` (`getSignals`), `tests/integration/budget-queries.test.ts`; plan approved 2026-11-30
- **Confirmed:** 2026-11-30

### C-003 · GET /api/comparatii — year-over-year comparison by axis
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** `src/app/(buget)/page.tsx` (DS-001), `src/app/(buget)/comparatii/page.tsx` (DS-004) call the same functions in `src/db/budget-queries.ts`; outside clients use the HTTP route.
- **Interface:** `GET /api/comparatii?axa=domeniu|sectiune|sursa|capitol&unitate=lei|per-locuitor` (defaults `domeniu`, `lei`). 200: `{ axa, unitate, ani[], totaluri[], randuri[] }`; each row `{ cheie, denumire, ani: [{ an, aprobat, realizat, rataExecutie, variatie, fataDeAn, note[] }] }`, with `note[]` from the taxonomy mappings that matched lines of that year (D-009). `per-locuitor` divides by the population and answers 400 `{ error: "populatie_lipsa" }` when a published year has none. 400 `parametru_invalid` for a bad parameter. Full shape: `docs/API.md`.
- **Evidence:** `src/app/api/comparatii/route.ts`, `src/db/budget-queries.ts` (`getComparison`), `tests/integration/budget-queries.test.ts`; plan approved 2026-11-30
- **Confirmed:** 2026-12-01

### C-004 · GET /api/explorator — one level of the explorer (DS-002, Q-006)
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** `src/app/(buget)/explorator/page.tsx` (DS-002) calls `getExplorer` in `src/db/explorer-queries.ts`; outside clients use the HTTP route.
- **Interface:** `GET /api/explorator?an=&view=functional|economic&domeniu=&cod=&titlu=&sectiune=` (all optional; `domeniu` and `cod` functional only, `cod` needs `domeniu`; `titlu` and `sectiune` economic only, `titlu` needs `cod`). 200: `{ an, aniPublicati, view, domeniu, cod, titlu, sectiune, nivel, cale[], total, totalAn, copii[], note[] }`; each child `{ cheie, cod, denumire, eticheta, culoare, aprobat, realizat, rataExecutie, pondere, ponderePlati, note[], detalii, linieUnica, subnivel }`. Amounts strings of bani, rates and shares basis points (D-019). 400 `parametru_invalid` (with `parametru`), 404 `an_nepublicat`, 404 `nivel_inexistent`. Full shape: `docs/API.md`.
- **Evidence:** `src/app/api/explorator/route.ts`, `src/db/explorer-queries.ts`, `src/lib/budget/explorer.ts`, `tests/integration/explorer-queries.test.ts`, `tests/unit/explorer.test.ts`, `tests/e2e/explorer.spec.ts`; plan "Explorer and search" approved 2026-11-30
- **Confirmed:** 2026-11-30

### C-005 · GET /api/explorator/csv — CSV of the explorer's current node (Q-004, D-021)
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** the "Export CSV" link of DS-002 (`src/app/(buget)/explorator/filter-bar.tsx`); users' spreadsheets.
- **Interface:** same parameters and errors as C-004. 200 `text/csv; charset=utf-8`, attachment `buget-sura-mare-<an>-<view>-<cod>.csv`: UTF-8 with BOM, first line `sep=;`, then `;`-separated with CRLF; amounts in whole lei, execution rate as a whole percent (no decimal separator, D-021); a code with no dot or one dot, or shaped like a date (`20.01.30`), as `="<code>"`; ASCII header `An;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie`; one row per detail line under the node, in file order; `Denumire` transliterated to ASCII (D-021). Full description: `docs/API.md`.
- **Evidence:** `src/app/api/explorator/csv/route.ts`, `src/lib/budget/csv.ts`, `tests/unit/csv.test.ts`, `tests/e2e/explorer.spec.ts`; plan "Explorer and search" approved 2026-11-30; format changed 2026-11-30, plan "Polish after the live check"
- **Confirmed:** 2026-12-01

### C-006 · GET /api/cautare — line-name search per published year (DS-003, D-021)
- **Status:** approved
- **Date:** 2026-11-30
- **Consumers:** `src/app/(buget)/cautare/page.tsx` (DS-003) calls `searchLines` in `src/db/explorer-queries.ts`; outside clients use the HTTP route.
- **Interface:** `GET /api/cautare?q=` (3–100 characters after trimming). 200: `{ q, ani: [{ an, total, rezultate: [{ tip: "cheltuieli"|"venituri", cod, denumire, aprobat, realizat, rataExecutie, explorator }] }] }`, every published year newest first, at most 50 results per year. 400 `parametru_invalid` (`q`). Full shape: `docs/API.md`.
- **Evidence:** `src/app/api/cautare/route.ts`, `src/db/explorer-queries.ts`, `tests/integration/explorer-queries.test.ts`, `tests/e2e/explorer.spec.ts`; plan "Explorer and search" approved 2026-11-30
- **Confirmed:** 2026-12-01

### C-007 · GET /api/cautare/csv — CSV of the search results (D-028)
- **Status:** approved
- **Date:** 2026-12-01
- **Consumers:** the „Exportă rezultatele CSV” button of DS-003 (`src/app/(buget)/cautare/page.tsx`); users' spreadsheets.
- **Interface:** `GET /api/cautare/csv?q=` (same parameter and 400 as C-006). 200 `text/csv; charset=utf-8`, attachment `buget-sura-mare-cautare-<q>.csv`: every match in every published year, newest first; header `An;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie;Tip`; D-021 format rules. Full description: `docs/API.md`.
- **Evidence:** `src/app/api/cautare/csv/route.ts`, `src/lib/budget/csv.ts`, `tests/unit/csv.test.ts`, `tests/e2e/explorer.spec.ts`; plan "Cycle 8" approved 2026-12-01
- **Confirmed:** 2026-12-01

### C-008 · GET /api/comparatii/csv — CSV of the comparison by axis (D-028)
- **Status:** approved
- **Date:** 2026-12-01
- **Consumers:** the „Export CSV” button of DS-004 (`src/app/(buget)/comparatii/page.tsx`); users' spreadsheets.
- **Interface:** `GET /api/comparatii/csv?axa=domeniu|sectiune|sursa|capitol` (default `domeniu`; 400 `parametru_invalid` for a bad `axa` and for any `unitate`). 200 `text/csv; charset=utf-8`, attachment `buget-sura-mare-comparatii-<axa>.csv`: one row per category and published year, then a `Total` row per year; header `An;Axa;Cod;Categorie;Suma Aprobata;Suma Executata;Procent Executie;Variatie Procent`; lei nominali; D-021 format rules. Full description: `docs/API.md`.
- **Evidence:** `src/app/api/comparatii/csv/route.ts`, `src/lib/budget/csv.ts`, `tests/unit/csv.test.ts`, `tests/integration/budget-queries.test.ts`, `tests/e2e/budget.spec.ts`; plan "Cycle 8" approved 2026-12-01
- **Confirmed:** 2026-12-01

## Consumed

## External
