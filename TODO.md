# TODO — proiect_web1

What remains after Step E (data foundation, PR #1). Each item starts with `/plan`.
Ledger references point to `docs/agents/`.

## Next plan
- [x] **Next.js + login + deploy** (PR #4) — scaffold, roles, admin reset (D-015, D-016, D-017).
  Live on https://proiect-web1.vercel.app.

## Application
- [ ] **API + `docs/agents/CONTRACTS.md`** — Route Handlers / Server Actions for the
  screens; every endpoint the UI relies on recorded as a provided contract (C-).
- [x] **Upload with mapping assistant** (D-024) — admin uploads XLSX/CSV; the assistant produces
  the `ColumnLayout` the parser already accepts; layouts saved by name and reused.
  Required: the parser input limits in Q-008 (file size, sheet range, rows, ZIP signature).
- [ ] **Screens from the mocks** — DS-001 … DS-007 from `docs/design/mocks/`. DS-002
  (explorer) must first be redrawn for the two treemap views decided in Q-006, and
  confirmed (it is back to `draft`). All values come from SQL; the mock figures are
  illustrative (DESIGN.md → Mock data). Indicators: D-010 (signals), D-011 (rates,
  balance, inflation), D-012 (display mode in the URL).
- [x] **Annotations + CSV export** (D-025, D-021) — annotations with moderation (`pending` →
  `approved` / `rejected`); CSV export of the current selection, CSV only (Q-004, D-014).
- [x] **Publication route** (PR #6, D-018) — publish a reconciled batch with the D-004
  gate. Required: the route never accepts `reconciliation_status` from the client (Q-009); every
  difference gets a possible-explanation type (Q-009); switching the published batch when
  a file is re-parsed (PATTERN-005). Done: 6 imports published on live 2026-11-29.
- [x] **Taxonomy seed** (PR #6, D-018) — `budget_categories` and `budget_taxonomy_mapping`
  rows from `docs/SCOPE.md` §2.2 (D-009), PNRR under „Fonduri Europene” with its note.
  Mapping tests on the real moved chapters: FEADR (`48.02.04` → `45.02.53`) and PNRR
  (`42.02.88` → `43.02.49`). Still to do with the mapping editor in /admin: writes must
  reject overlapping year ranges.

## Data and open questions
- [ ] **INS data (Q-002)** — population and CPI for 2022, 2024, 2025, entered by the
  user into `locality_stats`; no estimated values.
- [ ] **Q-007** — how to join name fragments that end in a hyphen
  (`cheltuie- lilor` vs `administrativ- teritoriale`); then bump `PARSER_VERSION` and
  re-import.

## Submission
- [ ] **`SUBMISSION.md`**
- [ ] **Video**
