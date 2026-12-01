# Explorator de Buget Local — Comuna Șura Mare (P09)

Aplicație web de tip *civic-tech / data-journalism* pentru analiza, explorarea interactivă și reconcilierea execuției bugetare a Comunei Șura Mare, Județul Sibiu, pe anii **2022**, **2024** și **2025**.

Proiect dezvoltat în cadrul cursului de Dezvoltare Web (Anul 3, Semestrul 1), categoria B (Date Publice).

**Aplicația live:** https://proiect-web1.vercel.app · **Predare:** [SUBMISSION.md](SUBMISSION.md)

**Ce face aplicația, pe scurt:** importă execuția bugetară reală a comunei (fișiere XLSX/CSV), verifică fiecare import printr-un raport de reconciliere înainte de publicare, mapează codurile bugetare din ani diferiți pe o taxonomie comună și le face explorabile:
* `/`: răspunsul la întrebarea jurnalistei;
* `/explorator`: treemap cu drill-down;
* `/cautare`: căutare în denumiri, cu rezultate pe ani;
* `/comparatii`: comparații an/an, în lei sau pe locuitor;
* `/audit`: rapoartele de reconciliere, maparea explicată și fișierele originale;
* trei exporturi CSV: selecția din explorator, rezultatele căutării și comparațiile.

---

## 1. Scopul Proiectului (Scope)

Bugetele administrației locale sunt publicate de regulă în formate greu accesibile (PDF-uri scanate sau Excel-uri cu mii de coduri contabile greu de descifrat). Scopul acestei aplicații este de a:
1. **Normaliza și curăța datele reale:** Importă execuțiile bugetare din fișiere `.xlsx`/`.csv`, detectează anomaliile contabile reale (ex. dublarea blocului `5002 TOTAL CHELTUIELI`, denumiri multi-line, valori negative legitime) și verifică integritatea prin reconciliere matematică automată.
2. **Oferi transparență cetățenilor:** Traduce codurile bugetare tehnice într-o taxonomie prietenoasă pe două axe (Funcționare vs. Investiții și 7 domenii tematice clare).
3. **Răspunde întrebărilor jurnaliștilor locali:** Afișează imediat în pagina principală evoluția reală a investițiilor, rata de realizare efectivă, alertele de variație majoră (>30% / >50%) și proiectele cu execuție zero.
4. **Permite explorarea detaliată și participarea civică:** Vizualizare Treemap în două vederi, funcțională (Domeniu → Capitol → Subcapitol → Paragraf) și economică (Capitol → Titlu → Articol) (Q-006), comparații an/an cu funcții analitice SQL, calcul pe cap de locuitor (per capita) și adnotări moderate pe fiecare linie de buget.

Documentul complet de scop se găsește în [docs/SCOPE.md](docs/SCOPE.md).

---

## 2. Cele 3 Variabile ale Proiectului

### Variabila 1: Localitatea și Anii Analizați
* **Localitate:** Comuna Șura Mare, Județul Sibiu (CUI: 4241184).
* **Ani de date:** **2022**, **2024**, **2025** (date complete de execuție bugetară publicate).
* **Decalajul 2023:** Rapoartele pe 2023 lipsesc din arhiva publică online (existau doar date parțiale până în luna septembrie). Discontinuitatea 2022 → 2024 este marcată explicit pe grafice și tabele, fără estimări fictive.
* **Indicatori de context:** Populația (Recensământul 2021, INS, D-020) este în `locality_stats`, încărcată cu `npm run db:seed-population`; IPC nu este introdus (Q-002), deci ajustarea la inflație nu este afișată. Nu există editor în `/admin` (D-027).

### Variabila 2: Taxonomia Comună pe Două Axe
* **Axa 1 (Funcționare vs. Investiții/Dezvoltare) — Clasificație Economică:**
  * *Funcționare:* Titlurile 10 (Personal), 20 (Bunuri & servicii), 30 (Dobânzi), 40 (Subvenții), 55 (Transferuri), 57 (Asistență socială), 59 (Alte cheltuieli), 81 (Credite), 85 (Plăți ani precedenți).
  * *Investiții & Dezvoltare:* Titlurile 56, 58, 60, 61 (Proiecte PNRR / fonduri europene nerambursabile), 71 (Active nefinanciare), 72 (Active financiare).
* **Axa 2 (7 Domenii Cetățenești) — Clasificație Funcțională:**
  1. *Drumuri și Transport* (Cap. 84.02 — inclusiv drumuri, poduri și străzi)
  2. *Apă, Canalizare și Mediu* (Cap. 70.02.05 și Cap. 74.02)
  3. *Iluminat Public și Dezvoltare Locală* (Cap. 70.02, exclusiv 70.02.05)
  4. *Educație și Cultură* (Cap. 65.02 și Cap. 67.02)
  5. *Asistență Socială și Sănătate* (Cap. 68.02 și Cap. 66.02)
  6. *Administrație, Ordine Publică și Datorie* (Cap. 51.02, 54.02, 55.02, 61.02)
  7. *Agricultură și Alte Acțiuni Economice* (Cap. 83.02 și 87.02)
* **Gruparea Veniturilor (3 surse):** Taxe și venituri locale (03.02–18.02, 30.02–36.02), Sume de la bugetul de stat (11.02, 42.02, 43.02, fără PNRR), Fonduri Europene (45.02, 48.02 și PNRR: 42.02.88, 42.02.89, 43.02.49, cu nota că banii PNRR vin de la UE prin bugetul de stat).
* **Compromisuri documentate:**
  * Capitolele mutate între ani (FEADR `48.02.04` → `45.02.53`, PNRR `42.02.88` → `43.02.49`) sunt mapate pe aceeași categorie, cu nota vizibilă.
  * `37.02` (transferuri între secțiuni) rămâne necategorisit, deci și `37.02.01` (donații și sponsorizări).
  * Investițiile sunt urmărite la nivel de subcapitol, pentru că sursele nu au coduri de proiect.
  * Lista completă este în [SUBMISSION.md](SUBMISSION.md).

### Variabila 3: Întrebarea Jurnalistului pe Pagina Principală
* **Întrebare extrasă din interviul real ([INTERVIEW.md](INTERVIEW.md) — Nițu Laura, jurnalist local):**
  > *„Cum au evoluat investițiile în comuna Șura Mare în perioada 2022–2025 și câți dintre banii alocați au fost cheltuiți efectiv?”*
* **Răspunsul vizual imediat (Hero Dashboard):**
  * Card de sinteză: Sume prevăzute vs. plăți efective pe investiții (2022, 2024, 2025), rată de execuție % și raportul Funcționare vs. Investiții.
  * 4 KPI-uri anuale: Buget aprobat, Încasări (pe 3 surse), Cheltuieli, „Sold (încasări − plăți)” (D-011).
  * Grafic ponderi pe cele 7 domenii tematice.
  * Semnale automate (D-010): variații an/an ale plăților peste +30% și +50% (procent și valoare în lei), la nivel de subcapitol, cu 2024 comparat „față de 2022” + lista subcapitolelor bugetate cu execuție 0% sau <10%.

---

## 3. Rulare locală în 5 minute

Ai nevoie de Node.js 24 sau mai nou (`engines` în `package.json`; CI folosește 26) și de Docker.

```bash
cp .env.example .env          # alege parolele locale
npm ci
npm run db:up                 # docker compose up -d --wait db: PostgreSQL 16, bazele budget și budget_test
npm run db:migrate            # schema din drizzle/
npm run db:import             # cele 6 fișiere din data/raw (status „reconciled”, nepublicate)
npm run db:seed-taxonomy      # categoriile și mapările (D-009, D-018)
npm run db:seed-population    # populația 4529, Recensământul 2021 (D-020)
npm run db:seed-admin         # primul admin, din ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME
npm run dev                   # http://localhost:3000
```

Un import nu se publică singur. Intră în `/admin` cu contul de admin și apasă „Publică” la fiecare dintre cele 6 importuri; abia apoi `/`, `/explorator`, `/comparatii` și `/audit` au date.

Teste:

```bash
npm run typecheck
npm test                      # unitare (parser, reconciliere, taxonomie, cele 6 fișiere reale)
npm run test:db               # integrare, pe TEST_DATABASE_URL (numele trebuie să se termine în _test; fiecare test face rollback)
npm run build && npm run test:e2e   # Playwright; prima dată: npx playwright install chromium
npm run screenshots           # capturile DS-001 … DS-008 în docs/design/screens/ (după build)
```

CI (`.github/workflows/ci.yml`) rulează pe fiecare push și pull request: typecheck, testele unitare, testele de integrare, build-ul, testele E2E și verificarea registrului din `docs/agents/`.

### Variabile de mediu

Exemplul complet este în [.env.example](.env.example); fișierul `.env` nu se pune în git.

| Variabilă | Unde | Ce face |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | local | Contul și baza containerului PostgreSQL din `docker-compose.yml` |
| `DATABASE_URL` | local și producție | Baza aplicației (local Docker, în producție Neon) |
| `TEST_DATABASE_URL` | local și CI | Baza testelor de integrare și E2E; numele trebuie să se termine în `_test` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | o singură dată | Primul admin, creat de `npm run db:seed-admin` (un cont existent nu se schimbă) |
| `BLOB_STORE_ID` sau `BLOB_READ_WRITE_TOKEN` | producție | Fișierele originale în Vercel Blob (D-016); fără ele, în folderul local `uploads/` |
| `VERCEL_PROJECT_PRODUCTION_URL` | producție (setată de Vercel) | Adresa site-ului pentru canonical și sitemap (D-029); fără ea, `http://localhost:3000` |

---

## 4. Arhitectură

```mermaid
flowchart LR
  B[Browser] -->|pagini, URL cu starea| P[Next.js App Router<br/>/ · /explorator · /cautare · /comparatii · /audit]
  B -->|formulare| A[Server Actions<br/>login, upload, publicare, adnotări, moderare]
  B -->|JSON / CSV| R[Route Handlers<br/>/api/* · /audit/an/tip]
  P --> Q[src/db/budget-queries.ts<br/>agregări SQL: GROUP BY, LAG]
  R --> Q
  A --> G[requireRole]
  G --> I[src/lib/budget<br/>parser, reconciliere, taxonomie]
  I --> DB[(PostgreSQL 16<br/>Docker local / Neon)]
  Q --> DB
  A --> F[FileStorageService]
  R --> F
  F --> FS[(uploads/ local<br/>Vercel Blob în producție)]
  S[scripts/: db:import, seed-uri] --> I
```

* Paginile și rutele API folosesc aceleași funcții de citire din `src/db/budget-queries.ts` (PATTERN-009); agregările se fac în SQL, nu în JavaScript.
* Sumele sunt `BIGINT` în bani de la import până la afișare (D-007).
* Detalii: [docs/agents/ARCHITECTURE.md](docs/agents/ARCHITECTURE.md) și [docs/API.md](docs/API.md).

---

## 5. Stiva Tehnologică (Tech Stack)

Conform deciziei arhitecturale [D-002](docs/agents/DECISIONS.md#d-002--full-technology-stack-and-architecture):

* **Runtime & Framework:** Node.js, TypeScript, Next.js (App Router, Server Actions, Route Handlers)
* **Design & UI:** Tailwind CSS (bazat pe tokenii din [docs/design/DESIGN.md](docs/design/DESIGN.md)), suport Light/Dark mode, URL state sincronizat prin `searchParams`
* **Bază de date & SQL:** PostgreSQL 16 (local prin Docker Compose, în producție pe Neon, D-015), accesat prin `pg` / Drizzle ORM
  * Calcule analitice și comparații an/an executate nativ în SQL (`GROUP BY`, `CTE`, `LAG()`)
  * Conform [D-003](docs/agents/DECISIONS.md#d-003--exact-numeric-representation-for-monetary-values) și D-007: sume monetare stocate exact ca `BIGINT` (în bani), fără `FLOAT`
* **Vizualizări Interactive:** Apache ECharts (`echarts`, importat modular) cu Treemap pentru drill-down ierarhic; fără export PNG/SVG al graficelor (D-027), datele se exportă în CSV
* **Parsare Fișiere:** `xlsx` (SheetJS) server-side cu parsare structurată a rapoartelor financiare oficiale
* **Motor de Reconciliere:** Conform [D-004](docs/agents/DECISIONS.md#d-004--reconciliation-tolerance-and-publication-gate): toleranță de rotunjire ±1,00 leu, justificare textuală obligatorie (≥20 caractere) pentru publicarea fișierelor cu discrepanțe
* **Testare:** Vitest (unit/integration) + Playwright (end-to-end)

---

## 6. Structura Ecranelor

1. `/` — **Tablou de bord principal:** Răspunsul direct la întrebarea din interviu, KPI-uri anuale, semnale automate.
2. `/explorator` — **Explorator de Buget:** Treemap în vederea funcțională și în cea economică (Q-006), filtre dinamice, export CSV (doar CSV, D-014), adnotări pe linii bugetare. `/cautare` și `/comparatii` au și ele export CSV (D-028).
3. `/cautare` — **Căutare & Detalii:** Căutare liberă după cuvinte-cheie în denumirile de indicatori pe toți anii.
4. `/comparatii` — **Comparații An/An & Indicatori:** Comparație an/an pe domeniu, secțiune, sursă sau capitol (`LAG()` în SQL), în lei sau pe locuitor; fără ajustare la inflație (IPC lipsește, Q-002).
5. `/audit` — **Metodologie, Audit & Reconciliere:** Rapoartele publice de reconciliere pe fiecare an și fișier, „Cum am comparat anii” (de exemplu „În 2024, FEADR era raportat sub 48.02.04”), ce rămâne necategorisit și de ce, descărcarea fișierelor originale (XLSX sau CSV, așa cum au fost încărcate; `?an=` pentru un singur an).
6. `/login` / `/register` — **Autentificare:** Sistem simplu email/parolă securizat cu bcrypt și sesiuni HTTP-only. Parolele le resetează adminul (D-013).
7. `/admin` — **Panou Administrare:** Import fișiere, reconciliere și aprobare publicare, moderare adnotări, resetarea parolelor. Mapările taxonomiei vin din `npm run db:seed-taxonomy` (fără editor, D-027).

---

## 7. Ce e gata și ce nu

### Gata
* Importul celor 6 fișiere reale, cu rapoartele de reconciliere publicate pe live pentru 2022, 2024, 2025.
* Upload de admin XLSX/CSV în doi pași: limite, previzualizare, asistent de mapare a coloanelor, layout-uri salvate și refolosite (D-024, D-030).
* Poarta de publicare: o discrepanță peste ±1 leu cere un motiv de cel puțin 20 de caractere (D-004).
* Taxonomia comună dependentă de an, cu notele vizibile (FEADR, PNRR), pe `/comparatii` și `/audit`.
* Tabloul de bord, exploratorul, căutarea, comparațiile, `/audit`, fiecare reproductibil din URL.
* Trei exporturi CSV: explorator (C-005), căutare (C-007), comparații (C-008).
* Valori pe locuitor (Recensământul 2021).
* Adnotări cu moderare (D-025).
* Roluri vizitator / utilizator / admin.
* Metadate, `robots.txt`, `sitemap.xml` și 404 reale (D-029).

### Nu e gata
Lista completă, cu motivele, este în [SUBMISSION.md](SUBMISSION.md) („Ce nu am terminat și de ce”). Pe scurt:
* ajustarea la inflație (IPC lipsește, Q-002);
* limita de încercări la login și înregistrare (Q-011);
* înregistrarea spune că un email are deja cont (Q-012);
* fără cache de date;
* scoase din scop (D-027): modul Cetățean/Analitic, editoarele de taxonomie și populație din `/admin`, exportul PNG/SVG al graficelor și respingerea unui import.

### În afara scopului
* Fără suport multi-localitate (doar Comuna Șura Mare).
* Fără estimare/interpolare speculativă a datelor pentru anul 2023.
* Fără procesare de plăți sau colectare taxe locale.
* Fără parsare OCR live din PDF (fișierele brute au fost convertite offline în `.xlsx`).
* Fără autentificare externă OAuth (Google/Facebook) sau servere de trimitere email-uri.
* Fără algoritmi de clasificare automată AI/LLM.
* Fără sincronizare API live cu Ministerul Finanțelor.
* Fără hartă a investițiilor și fără „proiecte”: fișierele de buget nu conțin locații sau identificatori de proiect.
* Fără export JSON: doar CSV (D-014).

---

## 8. Documentație și Referințe

* [docs/SCOPE.md](docs/SCOPE.md) — Documentul detaliat de specificații și scop agreat
* [DATA.md](DATA.md) — Documentația setului de date și anomaliile identificate în fișiere
* [INTERVIEW.md](INTERVIEW.md) — Transcriptul interviului cu jurnalistul local Laura Nițu
* [AGENTS.md](AGENTS.md) — Regulile de lucru și guvernanța registrului
* [docs/agents/DECISIONS.md](docs/agents/DECISIONS.md) — Registrul deciziilor arhitecturale
* [docs/agents/OPEN-QUESTIONS.md](docs/agents/OPEN-QUESTIONS.md) — Întrebările deschise
* [docs/design/DESIGN.md](docs/design/DESIGN.md) — Ghidul de stil și tokenii de design
