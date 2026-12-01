# TODO — proiect_web1

What remains after Step E (data foundation, PR #1). Each item starts with `/plan`.
Ledger references point to `docs/agents/`.

## Next plan
- [x] **Next.js + login + deploy** (PR #4) — scaffold, roles, admin reset (D-015, D-016, D-017).
  Live on https://proiect-web1.vercel.app.

## Application
- [x] **API + `docs/agents/CONTRACTS.md`** — C-001…C-008, described in `docs/API.md`.
- [x] **Upload with mapping assistant** (D-024) — admin uploads XLSX/CSV; the assistant produces
  the `ColumnLayout` the parser already accepts; layouts saved by name and reused.
  Required: the parser input limits in Q-008 (file size, sheet range, rows, ZIP signature).
- [x] **Screens from the mocks** — DS-001 … DS-007 implemented (`docs/design/registry.yaml`).
  Display mode (D-012) dropped by D-027.
- [x] **Annotations + CSV export** (D-025, D-021) — annotations with moderation (`pending` →
  `approved` / `rejected`); CSV export of the current selection, CSV only (Q-004, D-014).
- [x] **Publication route** (PR #6, D-018) — publish a reconciled batch with the D-004
  gate. Required: the route never accepts `reconciliation_status` from the client (Q-009); every
  difference gets a possible-explanation type (Q-009); switching the published batch when
  a file is re-parsed (PATTERN-005). Done: 6 imports published on live 2026-11-29.
- [x] **Taxonomy seed** (PR #6, D-018) — `budget_categories` and `budget_taxonomy_mapping`
  rows from `docs/SCOPE.md` §2.2 (D-009), PNRR under „Fonduri Europene” with its note.
  Mapping tests on the real moved chapters: FEADR (`48.02.04` → `45.02.53`) and PNRR
  (`42.02.88` → `43.02.49`). No mapping editor (D-027), so no write path to check for
  overlapping year ranges.

## Data and open questions
- [ ] **INS data (Q-002)** — population and CPI for 2022, 2024, 2025, entered by the
  user into `locality_stats`; no estimated values.
- [ ] **Q-007** — how to join name fragments that end in a hyphen
  (`cheltuie- lilor` vs `administrativ- teritoriale`); then bump `PARSER_VERSION` and
  re-import.

## Submission
- [ ] **`SUBMISSION.md`** — also list the known limits left by the full-project review
  (plan "Cycle 8", 2026-12-01): no rate limit on login, registration and annotations (Q-011);
  registration says an email has an account (Q-012); expired sessions were not cleaned before
  D-030; a pool of 3 connections and 10–13 queries per page, no data cache; the explorer
  recomputes the year's rollup per level, CSV and annotation; a wide CSV is refused while read
  (D-030) but the whole text is still decoded; exact or rounded matches are published without a
  reason (D-004); Q-009's database-level trigger is open; no JSON-LD; page content after the
  title streams in a hidden block (the loading skeleton stays).
- [ ] **Video**
