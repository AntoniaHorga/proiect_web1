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
- **Confirmed:** 2026-11-30

## Consumed

## External
