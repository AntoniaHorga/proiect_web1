# AGENTS.md — proiect_web1

<!-- graffino-agentic:begin v1 -->
## How we work here

**Before any work:** `git fetch --all --prune`, then `git pull --ff-only`. Stop on a
non-fast-forward or on uncommitted changes you did not make.

**Always load** (indexes; open the entry, or its topic file, before you rely on it):
`docs/agents/DECISIONS.md`, `docs/agents/PATTERNS.md`,
`docs/agents/CONTRACTS.md`, `docs/agents/OPEN-QUESTIONS.md`, `CONTEXT.md`.

**Load on demand:**

| When | Load |
|---|---|
| You rely on an entry | the entry, or its topic file under `docs/agents/<kind>/` |
| Structural work | `docs/agents/ARCHITECTURE.md` |
| Old code or a past decision needs explaining | `docs/agents/DECISIONS-SUPERSEDED.md`, `PATTERNS-SUPERSEDED.md` (never obeyed) |
| UI work | `docs/design/DESIGN.md`, `docs/design/registry.yaml` |

**Flow:** a change to more than a few lines, or one with a design choice, starts with
`/plan`. The approved plan runs with `/build`. Small fixes go straight to build, with
tests first where tests exist.

### The gate
Ask yourself: **does this change something already approved?**
- **Do, then report:** add a `candidate` pattern; add or answer an open question
  (only with an answer the user gave); write a `Proposed answer` the evidence
  supports (the question stays `investigating` until the user confirms it); fix a
  typo, link or moved path; code that follows the approved entries.
- **Propose and wait:** change, supersede or delete an `approved` pattern or
  decision; promote `candidate → approved`; add a decision; code that contradicts an
  entry. Use this shape, then stop:

```text
PROPOSAL: <add-decision | change | supersede | promote | delete>
- Existing: <ID and what it says, or "none">
- Proposed: <the new rule>
- Why now: <what changed>
- Impact: <files that follow the old rule>
- If approved: <old ID> → superseded-by <new ID> (kept, not deleted)
```
Before you propose, check `docs/agents/REJECTED.md`: never re-propose a rejected item
without new evidence. A rejected proposal is added there with the reason.

### Hard rules
- Build only from `approved` entries. Unanswered means out of scope: record a Q-,
  never invent a value, a requirement or a behaviour.
- Add nothing nobody asked for. Note it as a suggestion instead.
- Build the smallest change that meets the approved criteria, reusing existing code.
  A new abstraction, dependency, configuration option, extension point or broad
  refactor needs a concrete reason today. Never at the cost of tests or error handling.
- Tests first where the repo has tests. Never change what an existing test asserts
  to make code pass; an assertion you think is wrong goes to the user.
- Never write a secret, token, password or personal data into a file, commit or log.
- Never push, tag, release, or deploy without the user's go for that action.
- When you cite past work, label the intent: **replicate** (only for an `approved`
  pattern) or **for awareness only**. History is not a template.
- The code wins over any document. When they disagree, say so and fix the document.
- Report honestly: a failed check is reported with its output; a skipped step is
  named with its reason.

### Ledger rules
- IDs are one sequence per kind in this repo: `D-`, `PATTERN-`, `C-`, `Q-`. Never renumber.
- A provided contract (C-) lives here only; consumers link to it. Changing one is a
  PROPOSAL, and the plan names the consumer files too.
- Superseded entries stay (`status: superseded-by <ID>`) so old code stays explainable.
  Their index lines live in `DECISIONS-SUPERSEDED.md` / `PATTERNS-SUPERSEDED.md`, not
  in the always-loaded indexes; the lint (`--fix`) moves them.
- After any ledger change: `python3 docs/agents/tools/ledger-lint.py --fix` (next free
  ID: `--next D`). It must pass.
- **Confirmed:** when the user confirms an entry in a plan, set `- **Confirmed:** <date>`
  on it. Any edit to an entry removes its Confirmed line.
- A new reusable practice becomes a `candidate` pattern in the same session.
- A settled constraint becomes a decision PROPOSAL in the same session.
<!-- graffino-agentic:end -->

## 1. What this repo is
Web application project for university coursework (3rd Year, Semester 1 Web Development).
Developed and run locally by the student.
Domain: P09, local budget explorer for Comuna Șura Mare (2022, 2024, 2025); see `docs/SCOPE.md` and `DATA.md`.

## 2. Stack and commands
Node.js + TypeScript, Next.js (App Router) + React + Tailwind CSS v4, PostgreSQL 16 via
`pg` + Drizzle ORM (Docker locally, Neon in production, D-015), SheetJS (`xlsx`, pinned
CDN tarball) for parsing, bcryptjs for passwords, Vitest and Playwright for tests (D-002,
D-006, D-007), Apache ECharts (`echarts`, DS-002 treemap, D-002). Copy `.env.example` to `.env` first.

```bash
npm ci                 # install
npm run typecheck      # tsc --noEmit
npm test               # unit tests (parser, reconciliation, the six files in data/raw)
npm run db:up          # start PostgreSQL 16 (docker compose), creates budget + budget_test
npm run db:generate    # generate a migration from src/db/schema.ts into drizzle/
npm run db:migrate     # apply migrations to DATABASE_URL
npm run db:import      # import data/raw/*.xlsx (status reconciled, never published)
npm run test:db        # integration tests on TEST_DATABASE_URL (*_test only, each test rolls back)
npm run db:seed-admin  # first admin from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME (never overwrites)
npm run db:seed-taxonomy  # categories and mappings of docs/SCOPE.md §2.2 (D-009, D-018; never overwrites)
npm run db:seed-population  # population 4529, Census 2021, for every published year (D-020; fills only an empty value)
npm run dev            # Next.js dev server on DATABASE_URL (http://localhost:3000)
npm run build          # production build
npm run test:e2e       # Playwright on `next start` with TEST_DATABASE_URL; run `npm run build` first
                       # first time: npx playwright install chromium (WSL/Linux: sudo npx playwright install-deps chromium)
npm run screenshots    # DS screens, light + dark, mobile + desktop → docs/design/screens/ (after build)
python3 docs/agents/tools/ledger-lint.py   # ledger lint
```
CI (`.github/workflows/ci.yml`) runs typecheck, unit tests, integration tests, the build,
the E2E tests and the ledger lint on every push and pull request.

## 3. Layout
- `src/app/` — Next.js routes (`/`, `/login`, `/register`, `/admin`) and Server Actions
- `src/server/` — server-only helpers: the web database pool, `requireRole()` route checks
- `src/lib/` — pure logic: `money.ts` (bani), `budget/` (layout, parser, reconciliation), `auth/` (passwords, sessions, roles)
- `src/db/` — Drizzle schema, client, file import
- `drizzle/` — generated SQL migrations (never edited by hand)
- `scripts/` — command-line entry points (`import-raw.ts`, `seed-admin.ts`, `seed-taxonomy.ts`)
- `tests/unit/`, `tests/integration/` — Vitest suites; `tests/e2e/` — Playwright
- `data/raw/` — official source files (XLSX, original PDFs)
- `.claude/` — agent skills (`plan`, `build`) and agent definitions (`planner`, `builder`)
- `.agents/` — Antigravity configuration and skill registration
- `docs/agents/` — knowledge ledger: decisions, patterns, contracts, open questions, architecture, guide
- `docs/design/` — design tokens, registry, and mock specifications

## 4. Rules for this repo
- Keep all documentation in plain English.
- All code changes follow `/plan` then `/build`.
- Do not introduce external libraries or complex frameworks without approval.

## 5. Release
- Default branch: `main`.
- Development occurs on local feature branches (`feat/`, `fix/`, `chore/`).
- Merges to `main` are local fast-forward or `--no-ff` on explicit user approval.
- Do not push to remote without user confirmation.

## 6. Definition of done
- Code implements the approved plan without unrequested additions.
- `npm run typecheck`, `npm test` and `npm run test:db` pass.
- For UI: responsive, adheres to `docs/design/DESIGN.md` guardrails.
- New practices recorded as candidate patterns; open points recorded as Q- entries.
