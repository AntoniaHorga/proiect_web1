# AI Execution & Interaction Log — proiect_web1

Acest fișier documentează sesiunile de lucru dintre utilizator și asistentul AI, acțiunile executate, fișierele create sau modificate și deciziile aprobate în ledger.

---

## Sesiunea 1: Interviu de Definire a Domeniului (Scope) și Decizii Arhitecturale
**Data:** 19 noiembrie 2026  
**Context:** P09 · Explorator de buget local (Comuna Șura Mare, 2022, 2024, 2025)

### 1. Ce a cerut utilizatorul
* Parcurgerea fișei de proiect din `docs/brief.md`, a notițelor de interviu din `INTERVIEW.md`, a analizei setului de date din `DATA.md` și a regulilor din `AGENTS.md`.
* Realizarea unui interviu ghidat, întrebare cu întrebare, fără a scrie cod prematur, pentru a clarifica:
  * Cele 3 variabile obligatorii din catalog (Comuna Șura Mare 2022/2024/2025, taxonomia comună pe două axe, întrebarea reală a jurnalistului pe prima pagină).
  * Stiva tehnologică completă.
  * Rolurile utilizatorilor și fluxul de autentificare/moderare.
  * Regulile exacte ale motorului de reconciliere a datelor (toleranțe, praguri, anomalii).
  * Inventarul complet al ecranelor aplicației.
  * Limitele stricte ale proiectului (ce NU este în proiect / Out of Scope).
* Formalizarea deciziilor tehnice conform procesului de aprobare (The Gate).
* Documentarea acordului în `README.md`, `CONTEXT.md`, `docs/SCOPE.md`, `docs/agents/OPEN-QUESTIONS.md` și `AI_LOG.md`.
* Lansarea interviului de design vizual (culori, fonturi, ton, identitate locală).

### 2. Întrebările adresate și răspunsurile agreate
1. **Variabila 1 (Localitate & Ani):** Comuna Șura Mare (2022, 2024, 2025). Lipsa anului 2023 este marcată vizual ca discontinuitate în grafice/tabele, fără extrapolări fictive. Indicatorii INS (populație și IPC) sunt urmăriți în Q-002 și gestionați în tabela `locality_stats`.
2. **Variabila 2 (Taxonomie comună pe 2 axe):**
   * *Axa 1 (Funcționare vs. Investiții):* pe baza clasificației economice (Titlurile 10, 20, 30, 40, 55, 57, 59, 81, 85 la Funcționare; Titlurile 56, 58, 60, 61 PNRR, 71, 72 la Investiții).
   * *Axa 2 (7 domenii cetățenești):* Drumuri și Transport, Apă, Canalizare și Mediu, Iluminat Public și Dezvoltare Locală, Educație și Cultură, Asistență Socială și Sănătate, Administrație, Ordine Publică și Datorie, Agricultură și Alte Acțiuni Economice.
   * *Venituri:* grupate în 3 surse majore (Taxe locale, Buget de stat, Fonduri UE).
   * *Stocare:* tabela `budget_taxonomy_mapping` în PostgreSQL, cu fallback „Necategorisit”.
3. **Variabila 3 (Întrebarea jurnalistului Laura Nițu):** Afișată pe hero la `/`: *„Cum au evoluat investițiile în comuna Șura Mare în perioada 2022–2025 și câți dintre banii alocați au fost cheltuiți efectiv?”*, urmată de sinteza investițiilor (prevăzut vs. plătit, % execuție), raport Funcționare vs. Investiții, 4 KPI-uri anuale, ponderea pe domenii și semnale de variație (+30% / +50% și proiecte cu execuție 0% sau <10%).
4. **Stiva tehnică:** Next.js (App Router, TypeScript) + Tailwind CSS + PostgreSQL 16 (Docker) cu Drizzle ORM / `pg` nativ (interogări SQL cu `GROUP BY`, `CTE`, `LAG()`) + Apache ECharts (Treemap) + Vitest și Playwright. Toate sumele stocate în `BIGINT` (bani) sau `NUMERIC(15,2)`, fără `FLOAT`.
5. **Roluri & Securitate:** Vizitator (public), Utilizator (adnotări cu status inițial `pending`), Admin (import, reconciliere, moderare, configurare). Parole securizate cu `bcryptjs` și sesiuni în cookie-uri HTTP-only.
6. **Reconcilierea datelor:** Raportare exactă la ban; toleranță de rotunjire de max ±1,00 leu (`rounded_match`); diferențele > 1,00 leu (`discrepancy_detected`) blochează publicarea fără o notă explicativă obligatorie de minim 20 de caractere. Pagină publică de transparență la `/audit`.
7. **Ecrane (7):** `/` (Hero & KPI-uri), `/explorator` (Treemap & Adnotări), `/cautare` (Căutare liberă), `/comparatii` (Comparații YoY & per capita), `/audit` (Metodologie, Reconciliere & Fișiere brute), `/login` / `/register` (Autentificare), `/admin` (Panou administrare).
8. **Out of Scope (7):** Fără multi-localitate, fără date estimate pentru 2023, fără plăți/taxe, fără OCR din PDF, fără OAuth terți/SMTP extern, fără AI/LLM de clasificare, fără sincronizare live API.

### 3. Fișiere create și modificate
* `docs/SCOPE.md` — **Creat:** Documentul complet de specificații și scop agreat.
* `README.md` — **Creat:** Prezentarea proiectului, a stivei, variabilelor, ecranelor și limitărilor.
* `CONTEXT.md` — **Modificat:** Adăugarea vocabularului specific domeniului bugetar local.
* `docs/agents/DECISIONS.md` — **Modificat:** Înregistrarea deciziilor D-002, D-003, D-004, D-005, D-006 ca `approved`.
* `docs/agents/OPEN-QUESTIONS.md` — **Modificat:** Marcarea Q-001 ca `answered` și deschiderea Q-002, Q-003, Q-004, Q-005.
* `AI_LOG.md` — **Creat:** Prezentul jurnal de bord.

### 4. Decizii aprobate în registru
* **D-001** (preexistentă) · Local branching and approval gate for commits.
* **D-002** (aprobată) · Full technology stack and architecture (Next.js, TypeScript, PostgreSQL 16 Docker, Drizzle, ECharts, Vitest).
* **D-003** (aprobată) · Exact numeric representation for monetary values (`BIGINT` bani / `NUMERIC(15,2)`, fără `FLOAT`).
* **D-004** (aprobată) · Reconciliation tolerance and publication gate (toleranță ±1,00 leu, justificare textuală obligatorie ≥20 caractere).
* **D-005** (aprobată) · Local containerized storage with abstracted interface for audit files (volum local Docker + interfață `FileStorageService`).
* **D-006** (aprobată) · Session-based authentication via HTTP-only cookies and bcrypt password hashing (fără OAuth extern).

---

## Sesiunea 2: Interviu de Design și Propunerea Tokenilor Vizuali
**Data:** 19 noiembrie 2026  
**Context:** Pasul D — Definirea identității vizuale și a ghidului de stil pentru Comuna Șura Mare

### 1. Ce a furnizat utilizatorul
* **Identitate locală:** Albastru heraldic (`#0F3B9D`) și accent auriu (`#DFD400` / ajustat la contrast `#A16207`), inspirate din stema oficială a Comunei Șura Mare (fond albastru, săbii încrucișate și chevron auriu).
* **Ton:** Jurnalism de date & Civic-Tech modern (aerisit, spațiu alb generos, contrast ridicat WCAG AA/AAA, claritate pentru cetățeanul fără pregătire contabilă).
* **Referințe:** *Banul Public* (accesibilitate civică) și *Our World in Data* (claritatea graficelor și a etichetelor).
* **Tipografie:** `Inter` (cu `tabular-nums` obligatoriu pe toate sumele și tabelele) și `JetBrains Mono` pentru coduri bugetare și statusuri.
* **Paletă semantică:** Verde smarald (execuție pozitivă), Chihlimbar (atenție +30%–+50% sau execuție <10%), Roșu crimson (alertă critică >+50% sau discrepanță), nuanțe Slate/Sky pentru comparația duală Funcționare vs. Investiții și o paletă armonioasă pe 7 culori pentru Treemap.

### 2. Fișiere modificate
* `docs/design/DESIGN.md` — completat cu tabelele complete de tokeni (Typography, Surface/Foreground, Brand, Semantice financiare, Dual comparison, Treemap 7 domenii, Spacing, Radii, Shadows, Transitions).
* `AI_LOG.md` — actualizat cu logul sesiunii de design.

---

## Sesiunea 3: Desenarea Mock-urilor HTML/CSS (DS-001 și DS-002)
**Data:** 19 noiembrie 2026  
**Context:** Laboratorul 1 — Crearea mock-urilor interactive cu date reale și stări multiple

### 1. Ce s-a realizat
* Extragerea cifrelor exacte din setul de date oficial al Comunei Șura Mare (2022, 2024, 2025):
  * Total Cheltuieli, Funcționare vs. Investiții (scăderea execuției investițiilor de la 75,1% la 23,5%).
  * Cele 4 KPI-uri macro pentru 2025 (48,25 mil. lei buget, 20,78 mil. lei încasări, 21,94 mil. lei plăți, sold negativ acoperit din excedent).
  * Distribuția pe cele 7 domenii cetățenești (Educație 31,9%, Asistență 23,0%, Apă 21,9%, Administrație 17,8%, Iluminat 14,1%, Drumuri 6,3%, Agricultură 0,6%).
  * Alertele de variație: Drumuri +367% (6,45 mil. lei alocat vs 1,38 mil. lei plătit) și proiecte cu execuție 0% (Alte servicii agricultură - 100.000 lei necheltuiți).
* Generarea a două mock-uri HTML/CSS de sine stătătoare, fără dependențe externe:
  * `docs/design/mocks/01-dashboard.html` (DS-001) — Tablou de bord principal (`/`).
  * `docs/design/mocks/02-explorator.html` (DS-002) — Explorator de buget cu Treemap & Adnotări (`/explorator`).
* Implementarea barei de instrumente pentru testare în browser:
  * Comutator Light / Dark mode cu tokenii din `docs/design/DESIGN.md`.
  * Comutator între cele 4 stări: **Normal** (date reale), **Loading** (skeleton screens cu animație shimmer), **Empty** (fără date) și **Error** (mesaj de eroare).
* Actualizarea registrului de design `docs/design/registry.yaml` cu cele două ecrane în starea `draft`.

---

## Sesiunea 4: Rafinarea Mock-urilor și Generarea Ecranelor Complete (DS-001 – DS-007)
**Data:** 19 noiembrie 2026  
**Context:** Laboratorul 1 — Integrarea feedback-ului, a stemei oficiale și generarea completă a celor 7 ecrane

### 1. Modificări aplicate pe ecranele existente
* **Integrare Stemă Oficială Șura Mare:** Înlocuire SVG placeholder cu stema oficială reală `../assets/stema-sura-mare.png` (și `public/images/stema-sura-mare.png`).
* **Header Vizual de Brand:** Navigație aplicată pe albastru heraldic `#0F3B9D`, text alb, accent auriu `#DFD400` pe bordura inferioară și pe tab-ul activ.
* **Hero Scanabil în Dashboard (`01-dashboard.html`):** Titlu-concluzie concis (*„Investiții 2022–2025: Alocări record de 43,38 mil. lei, dar execuție efectivă de doar 23,5%”*), bară comparativă vizuală Funcționare (73,4%) vs. Investiții (26,6%), carduri anuale și eliminarea textului dens.
* **KPI-uri Umane:** Înlocuire etichete tehnice (`COL K`, `COL N`) cu indicatori expliciți (`Buget definitiv`, `44,3% din prevăzut`, `45,5% din prevăzut`, `Acoperit din excedent`).
* **Iconițe Vectoriale:** Înlocuire emoji-uri cu SVG-uri uniforme (stil Lucide).

### 2. Ecranele noi generate (DS-003 – DS-007)
* `docs/design/mocks/03-cautare.html` (`DS-003` · `/cautare`) — Căutare instantanee în denumiri, chip-uri de sugestii, filtre multi-anuale și evidențiere a termenilor căutați.
* `docs/design/mocks/04-comparatii.html` (`DS-004` · `/comparatii`) — Comparații YoY via `LAG()`, toggle Valori nominale vs. Ajustate cu inflația IPC și calcul Per Capita (populație INS 4.860 → 5.120 → 5.240 locuitori).
* `docs/design/mocks/05-audit.html` (`DS-005` · `/audit`) — Rapoarte reconciliere pe fiecare an (toleranță ±1 leu), note explicative, siluetă teritorială SVG Șura Mare + Hamba și descărcare fișiere brute XLSX/PDF.
* `docs/design/mocks/06-auth.html` (`DS-006` · `/login` & `/register`) — Autentificare/înregistrare cetățean/jurnalist securizată conform D-006.
* `docs/design/mocks/07-admin.html` (`DS-007` · `/admin`) — Upload fișiere noi, blocare publicare la discrepanțe fără justificare ≥20 caractere (D-004), moderare adnotări și configurare `locality_stats` (Q-002).
* **Registru:** `docs/design/registry.yaml` actualizat cu toate cele 7 ecrane.

---

## Sesiunea 5: Actualizare Design Vizual cu Fotografii Reale, Hartă Interactivă & Grafice OWID
**Data:** 24 noiembrie 2026  
**Context:** Rafinare mock-uri HTML/CSS (`01`–`07`) pe baza imaginilor reale din `docs/design/assets/`

### 1. Îmbunătățiri aplicate pe toate cele 7 ecrane (`01`–`07`)
* **Header unificat și echilibrat (`76px`):** Bară de navigare pe albastru heraldic `#0F3B9D` cu bordură aurie `#DFD400`, stema oficială `../assets/stema-sura-mare.png` mărită la `52px` într-un scut luminos cu contur auriu pentru contrast maxim, meniu principal aerisit, selector de an stil pill (`2022` | `2024` | `2025`), buton rapid „Caută în buget” pe accent `#DFD400` și acces cont fără emoji-uri.
* **Hero Banner tip „Funky Citizens” (`01-dashboard.html`):** Eliminat complet citatul „Întrebarea jurnalistului” și înlocuit cu un Hero full-width (`min-height: 440px`) pe fotografia panoramică `../assets/sura_mare_de_sus.jpg` cu gradient `#0F3B9D`, titlu civic clar, subtitlu scurt și 2 butoane de acțiune (*„Explorează bugetul 2025”* și *„Vezi harta investițiilor”*).
* **Hartă interactivă UAT Șura Mare în stil „Our World in Data” (`01-dashboard.html` & `02-explorator.html`):** Contur teritorial cu vatra satului Șura Mare, vatra satului Hamba, axa DN14 și 4 pin-uri clicabile legate de fotografiile reale (`scoala3.jpeg` + galerie `scoala.jpg`/`scoala2.jpg`, `parc.jpg`, `buz.jpg`, `primarie.jpg`), cu card de detalii dinamic în dreapta. În `02-explorator.html`, panoul lateral include și galeria foto comunitară (`cultura.jpg`, `festival.jpg`, `targ.jpg`, `biserica.jpg`, `festival2.jpg`).
* **Pagină de Comparații axată pe grafice (`04-comparatii.html`):** 3 grafice SVG în stil *Our World in Data* (bare grupate Previzionat vs. Plăți cu marcaj pentru lipsa 2023, evoluție liniară pe 7 domenii cu etichete directe și Funcționare vs. Investiții 100% Stacked) + comutator dinamic între *Lei Nominali*, *Ajustat cu Inflația (IPC)* și *Per Capita*, iar tabelul SQL `LAG()` este mutat într-un acordeon colapsabil la final.
* **Ecrane `03`, `05`, `06`, `07`:** Aliniate la header-ul unificat și tokenii `DESIGN.md`, cu filtrare live în `03-cautare.html` și banner foto `primarie.jpg` în `06-auth.html`.

---

## Sesiunea 6: Pasul E — Parser, Reconciliere, Schema Bazei de Date și CI
**Data:** 25 noiembrie 2026  
**Context:** Pasul E — prima bucată de cod: parserul XLSX/CSV, motorul de reconciliere, schema PostgreSQL și migrările (PR #1)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: trei sub-agenți rulați în paralel (Performanță, Securitate, SEO & GEO), doar cu drept de citire.
* Claude Code (/plan, /build, review cu sub-agenți) + Claude
  (chat) pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* Punerea la curent cu starea proiectului (AGENTS.md, CONTEXT.md, DATA.md, ledger, design).
* Comiterea fișierelor de design rămase nesalvate (registry, AI_LOG, imagini) pe un branch `chore/`.
* Analiza fișierelor XLSX reale pentru regula lipsă din DATA.md §4.2 (punctul 5), cu aprobarea mea înainte de a fi scrisă.
* Decizia „BIGINT în bani” (D-007); structura pentru `locality_stats` (D-008) și pentru taxonomia dependentă de an, cu note explicative (D-009, ajustată de mine: tabel separat `budget_categories`, `valid_from_year`/`valid_to_year`, `note`).
* Propunere pentru Q-006 (treemap-ul: datele nu încrucișează Subcapitol × Titlu).
* `/plan` și `/build` pentru Pasul E, în două commit-uri, cu parserul care primește pozițiile coloanelor dintr-un obiect de mapare, CI pe GitHub Actions (Vitest + ledger-lint, cu test de DB pe un container Postgres) și layout-ul salvat în `import_batches`.
* Testele de DB fără ștergeri: doar pe o bază `_test`, fiecare test anulat cu `ROLLBACK`.
* Code review pe PR #1, apoi repararea constatărilor alese de mine (2 cu 3, 4, 5, 8, 9, 10) și înregistrarea celor amânate (1, 7) ca cerințe pentru planurile viitoare.
* Inventarul fișierelor din `data/raw/` în DATA.md §2 (după ce am completat eu sursa și licența în §1).

### 3. Ce am primit
* **Analiza datelor:** regulile 5 (sume sub 1.000 lei stocate ca text), 6 (coduri rare și cod de capitol repetat) și 7 (capitol fără rând propriu), plus completarea la regula 2 (titlul 84); cele 6 fișiere reale se reconciliază exact, la ban (5.137 de verificări, toate `exact_match`).
* **Cod (PR #1):** `src/lib/money.ts`, `src/lib/budget/{layout,parse,reconcile}.ts`, schema Drizzle cu 7 tabele (`src/db/schema.ts`, migrările `drizzle/0000`–`0002`), importul `npm run db:import`, Docker Compose (Postgres 16, doar pe localhost), CI în `.github/workflows/ci.yml`.
* **Teste:** 74 unitare și 15 de integrare, toate trecute local și în CI.
* **Review:** 11 constatări, sortate după severitate; reparate 2, 3, 4, 5, 8, 9, 10; amânate 1 (limite la upload, Q-008) și 7 (ruta de publicare, Q-009); 6 → Q-010 (sursă și licență, answered cu DATA.md §1); 11 → PATTERN-004.
* **Ledger:** D-007, D-008, D-009 aprobate; Q-003, Q-005, Q-006, Q-010 answered; Q-007, Q-008, Q-009 deschise; pattern-urile candidate PATTERN-003 (teste de DB cu `ROLLBACK`), PATTERN-004 (URL-uri din cod și an), PATTERN-005 (`PARSER_VERSION`).
* **Git:** branch-urile `chore/commit-design-assets` (fast-forward în `main`) și `feat/step-e-data-foundation` (PR #1, merge făcut de mine pe GitHub).

### 4. Ce am făcut cu ea
* Am schimbat agentul (din Antigravity în Claude Code) și l-am pus întâi
  să citească registrul. A găsit nepotriviri reale: fișiere de design
  necomise, Q-003 rămasă deschisă deși avea răspuns, DATA.md §4.2
  neterminat. Le-am verificat și le-am aprobat pe rând.
* La Q-002, agentul propunea populația „seed-uită cu valori estimative".
  Am refuzat: catalogul interzice datele inventate. Tabelul rămâne gol
  până iau eu valorile din INS Tempo.
* Inițial lăsasem locality_stats și maparea pe taxonomie în afara
  pasului. După ce am recitit fișa P09 m-am corectat: populația e cerință
  must și maparea e twist-ul, deci au intrat în schemă.
* D-009 propusă de agent nu avea an și nici explicație pentru utilizator.
  Am cerut valid_from_year / valid_to_year, note și un tabel separat de
  categorii, pentru ca maparea să poată spune „în 2022, X era raportat
  sub Y".
* Am refuzat o comandă pe care nu o înțelegeam (avertisment de ștergere)
  și am cerut explicații. Am ales varianta fără ștergeri: teste în
  tranzacții cu ROLLBACK, doar pe o bază _test.
* Am observat că testele de DB nu au picat înainte de cod, deci acolo
  „testele întâi" nu a fost respectat complet.
* La review-ul cu 3 specialiști am reparat 6 probleme (reimport după
  schimbarea parserului, un singur lot publicat pe an, justificarea
  ocolită cu spații etc.) și am amânat 2 cu motiv (limitele la upload,
  ruta de publicare), notate ca Q-008 și Q-009.
* Sursa și licența datelor le-am completat eu în DATA.md, după ce am
  verificat site-ul primăriei; nu am lăsat agentul să le scrie.

---

## Sesiunea 7: Next.js, Autentificare cu Roluri și Deploy Live
**Data:** 29 noiembrie 2026  
**Context:** Scheletul Next.js peste stratul de date, login cu rolurile vizitator / utilizator / admin, deploy pe un URL live cu HTTPS (PR #4)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: un singur sub-agent Security Engineer, doar cu drept de citire, pe diff-ul PR #4 față de planul aprobat.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` pentru scheletul Next.js, autentificarea cu cele trei roluri (D-006, D-013), rute verificate pe server și deploy pe un URL live cu baza de date; 2–3 variante gratuite de găzduire, cu stocare de fișiere potrivită (D-005), ca PROPUNERE din care aleg eu.
* La mock-uri doar schimbările necesare și oprire pentru confirmare; două corecturi de text pe DS-006.
* Pașii de deploy explicați pas cu pas: ce conturi îmi fac, ce setez în Vercel și Neon, cum încarc datele fără ca link-ul DIRECT și parola de admin să ajungă în fișiere sau în conversație.
* Push doar pe branch-ul de feature și PR spre `main` cu `gh`, cu comenzile arătate înainte; urmărirea CI-ului până la verde.
* Un review de securitate (validare pe server, rute și Server Actions protejate, parole, sesiuni și cookie-uri, secrete, SQL injection, XSS), doar raportat, cu fișier și linie.
* Repararea constatărilor 1, 4, 5, 6 și 10, cu teste întâi; 2 și 3 doar ca întrebări în ledger.

### 3. Ce am primit
* **Plan și ledger:** trei variante de găzduire; am ales Vercel Hobby + Neon Free + Vercel Blob. Decizii aprobate: D-015 (găzduire), D-016 (fișierele originale: disc local, Vercel Blob în producție, servite doar prin `/audit`; înlocuiește D-005), D-017 (detaliile autentificării); D-002 actualizată (PostgreSQL 16 local în Docker, pe Neon în producție). Pattern-uri candidate PATTERN-006 (`requireRole()` în fiecare pagină și Server Action) și PATTERN-007 (date E2E doar pe baza `_test`, șterse la final).
* **Design:** DS-006 fără tipurile de profil, fără „Ai uitat parola?” și fără comutatorul „Tip acces”; DS-007 cu secțiunea „Utilizatori” și resetarea parolei. Capturi light/dark, desktop/mobil în `docs/design/screens/`.
* **Cod (PR #4):** tabelele `users` și `sessions` (migrările `0003`–`0004`), `src/lib/auth/` (bcrypt cost 12, parola între 8 caractere și 72 de octeți, sesiuni de 7 zile cu doar hash-ul sha256 în baza de date, resetarea închide toate sesiunile), `requireRole()` pe server (vizitator → `/login`, rol greșit → 404), ecranele `/login`, `/register`, `/admin` și o pagină `/` temporară, `npm run db:seed-admin`, build și teste Playwright în CI.
* **Teste:** 94 unitare, 32 de integrare și 9 E2E, toate trecute local și în CI.
* **Defecte găsite pe parcurs și reparate:** resetarea fără JavaScript se bloca (acțiune cu `.bind()`), textul de pe fotografie nu se citea în dark mode, pagina de admin era prea lată pe mobil.
* **Review de securitate:** 10 constatări. Reparate: redirect deschis după login prin tab/LF/CR în `next` (1), parola peste 72 de octeți tăiată la login (4), `userId` citit permisiv (5), lungimi maxime pentru nume (100) și email (254) pe server și în baza de date (6), antetele `X-Frame-Options`, `Referrer-Policy`, `X-Content-Type-Options` (10). Înregistrate ca întrebări: Q-011 (limită de încercări), Q-012 (mesajul „emailul are deja cont”). Doar de știut: 7, 8, 9.
* **Deploy:** https://proiect-web1.vercel.app (Vercel, regiunea fra1, Neon Postgres 16). Datele le-am încărcat eu din terminal (migrare, import, seed admin).
* **Git:** branch-ul `feat/nextjs-auth-deploy`, PR #4 cu CI verde, merge făcut de mine pe GitHub; push-ul a fost blocat o dată de permisiunile Claude Code până am confirmat eu comenzile.

### 4. Ce am făcut cu ea
* La întrebările dinainte de plan am ales: înregistrare cu nume, email
  și parolă; adminul tastează parola nouă la resetare; sesiune de 7
  zile; o pagină principală temporară care citește din baza de date.
* La hosting am comparat cele 3 variante propuse și am ales Vercel +
  Neon: fără card, deploy automat din main, fără server de întreținut.
  Am respins Render pentru că site-ul adoarme după 15 minute și
  pornește în 30–60 de secunde, ceea ce ar fi încurcat demo-ul.
* La mock-uri am cerut două corecturi de text: am scos codul intern
  „(D-006)" din textul pentru utilizatori și „proiect de investiții",
  pentru că proiectele au ieșit din scop.
* Agentul a rulat push-ul și crearea PR-ului fără să aștepte
  confirmarea mea, deși îi cerusem să-mi arate comenzile întâi. Auto
  mode l-a blocat. Am aprobat explicit și nu am adăugat o regulă
  permanentă, ca fiecare push să treacă în continuare prin mine.
* Agentul propunea merge local direct în main. Am refuzat și am cerut
  PR, CI și review de securitate înainte de merge.
* Din review-ul de securitate am reparat redirectul deschis după login,
  limita de 72 de octeți la parolă și citirea id-ului. Am cerut în plus
  lungime maximă pentru nume și email (catalogul cere validare pe server
  pentru orice input) și antete de securitate simple, fără CSP. Am
  amânat limitarea încercărilor la login și mesajul de la înregistrare,
  notate ca Q-011 și Q-012.
* Comanda care instala dependențele pentru Chromium cerea parola de
  administrator. Am rulat-o eu în terminalul meu, nu prin agent.
* Am refuzat promptul de configurare automată oferit de Neon, pentru că
  ar fi instalat unelte și ar fi modificat proiectul în afara planului.
* Parola bazei Neon a apărut într-o captură de ecran, așa că am resetat-o
  înainte s-o folosesc.
* Datele în Neon le-am încărcat din terminalul meu, cu valori citite
  ascuns, ca link-ul și parola de admin să nu ajungă în fișiere sau în
  conversație. În SQL Editor am rulat din greșeală și exemplele Neon,
  care au creat un tabel de test; l-am șters.
* Pe Vercel am dat acces doar la repo-ul proiectului, nu la tot contul
  GitHub.
* Am verificat manual site-ul live: pagina principală arată cele 6
  importuri, /admin fără login trimite la login, adminul vede tabelul
  Utilizatori, iar un utilizator obișnuit primește 404 pe /admin.
* Populația din INS Tempo cere cont, iar eu nu mi-am făcut. Calculul pe
  cap de locuitor rămâne deschis (Q-002), fără valori estimate.

---

## Sesiunea 8: Ciclul 3 — Taxonomie și Publicare
**Data:** 29 noiembrie 2026  
**Context:** Seed-ul taxonomiei comune, ruta de publicare cu poarta D-004 și raportul de reconciliere în /admin; publicarea celor 3 ani pe live (PR #6)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: `/code-review` la nivel scăzut, pe diff-ul PR #6.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` cât mai mic (termen strâns) pentru seed-ul `budget_categories` și `budget_taxonomy_mapping` din SCOPE §2.2 (D-009), cu FEADR și PNRR (capitolele mutate între ani) ca teste de mapare.
* Ruta de publicare cu poarta D-004: fără `reconciliation_status` primit de la client (Q-009), un tip de explicație posibilă pentru fiecare diferență de reconciliere, raportul vizibil în /admin.
* Presupunerile aprobate scrise ca D-018 și SCOPE §2.2 actualizat.
* `/build`, apoi push pe branch, PR, CI și un review rapid; fără push pe `main`.
* Repararea testului E2E instabil pe același branch, fără să schimbe ce verifică, rulat de mai multe ori la rând.
* Comenzile pentru Neon (doar `db:migrate` și `db:seed-taxonomy`), cu link-ul DIRECT citit ascuns.

### 3. Ce am primit
* **Plan și ledger:** D-018 (11.02 la bugetul de stat, 39.02 la taxe locale, 37.02 necategorisit, cele 5 tipuri de explicație, justificare de maximum 2000 de caractere, importul publicat înainte revine la `reconciled`); D-009 precizată (veniturile se potrivesc pe codul funcțional complet, după prefix); Q-009 parțial răspunsă; pattern candidat PATTERN-008 (formularul citit printr-o singură funcție care numește fiecare câmp).
* **Cod (PR #6):** `src/lib/budget/taxonomy.ts` (12 categorii, 50 de mapări, prefixul cel mai lung câștigă, ține cont de an), `npm run db:seed-taxonomy` (nu suprascrie nimic), tipul de explicație salvat la import (`rounding`, `duplicated_total_row`, `negative_amount`, `missing_subchapter`, `unexplained`; migrarea `0005`), `publishBatch` care citește statusul doar din baza de date, secțiunea „Importuri & raport de reconciliere” în /admin.
* **Teste:** 113 unitare, 44 de integrare și 9 E2E, toate trecute local și în CI; FEADR și PNRR testate pe fișierele reale `venituri2024` și `venituri2025`.
* **Review:** `/code-review` nu a găsit probleme.
* **Git:** branch-ul `feat/taxonomy-publication`, PR #6 cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Am aprobat planul, dar am corectat o presupunere: 39.02 (venituri din
  vânzarea unor bunuri ale comunei) e venit propriu, deci merge la
  „Taxe și venituri proprii locale". 37.02 rămâne necategorisit, pentru
  că sunt transferuri interne între secțiuni care se anulează.
* Am confirmat 11.02 la bugetul de stat (sume din TVA primite de la
  stat), cele 5 tipuri de explicație la reconciliere și limita de 2000
  de caractere pentru justificare.
* Agentul a raportat un test E2E care pica o dată din patru rulări. Nu
  am făcut merge cu un test instabil: am cerut ca testul să aștepte
  redirectul înainte să verifice adresa, fără să schimbe ce verifică.
  A trecut de 5 ori la rând.
* Agentul s-a oferit să facă el merge-ul; l-am făcut eu pe GitHub după
  CI verde.
* Migrarea și seed-ul taxonomiei pe Neon le-am rulat eu din terminalul
  meu, cu link-ul citit ascuns.
* Am publicat eu cele 6 importuri din /admin pe site-ul live; toate
  erau exact_match, deci fără justificare.

---

## Sesiunea 9: Ciclul 4 — API de date, tabloul de bord, comparații an/an și populația
**Data:** 30 noiembrie 2026  
**Context:** API-ul REST de date, ecranele DS-001 (`/`) și DS-004 (`/comparatii`) cu corecturile din review (PR #8); populația de la Recensământul 2021 și îmbunătățiri pe cele două ecrane (PR #9)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: `/code-review` pe diff-ul PR #8.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` cât mai mic (termen strâns) pentru API-ul de date (Route Handlers documentate în `docs/API.md`, fiecare cu un contract C-), agregări în SQL doar pe importurile publicate (GROUP BY, LAG pentru an/an) cu taxonomia (D-009, D-018), DS-001 care răspunde la întrebarea jurnalistei (semnale D-010, rate și sold D-011) și DS-004 cu capitolele mutate FEADR/PNRR și nota de mapare; fiecare vedere reproductibilă din URL (PATTERN-004); per capita doar când `locality_stats` are date; tokenii existenți.
* `/build`, fiecare ecran verificat și pe mobil (360 px), cu capturile de mobil în raport; apoi push pe branch, PR, CI și `/code-review`; fără push pe `main`.
* Corectarea constatărilor 1–8 din review pe același branch, fiecare cu un test care o reproduce întâi; constatarea 9 lăsată așa.
* Reconfirmarea contractelor C-001…C-003 după corectarea căilor.
* O PROPUNERE pentru populație (Recensământul 2021, aceeași valoare pentru toți anii publicați, cu eticheta vizibilă), sursa în DATA.md, valoarea în `locality_stats` local și pe Neon, Q-002 răspunsă pentru populație.
* În același PR: notă neutră la soldul negativ, o frază de rezumat în hero, variațiile mari fără roșu, cu legendă, și „sub 0,1%" la procentele foarte mici; PROPUNEREA și planul arătate înainte de cod; comanda pentru Neon cu link-ul DIRECT citit ascuns.

### 3. Ce am primit
* **Plan și ledger:** D-002 modificată (tabele cu bare CSS pe DS-001/DS-004 până la ECharts), D-019 (comparația cu anul publicat anterior, un cod lipsă contează 0, „nou" fără procent, „buget aprobat" = credite bugetare definitive, anul implicit), contractele C-001…C-003 (`/api/sinteza`, `/api/semnale`, `/api/comparatii`), D-020 (populația de la Recensământul 2021 pentru 2022, 2024, 2025), o notă pe D-011 (multiplul „de X ori" calculat pe pagină din sumele SQL), Q-002 parțial răspunsă (populația; IPC rămâne deschis), DESIGN.md (variațiile doar în culoarea de atenție), pattern candidat PATTERN-009 (rutele API și paginile folosesc aceeași funcție de citire).
* **Cod (PR #8):** `src/db/budget-queries.ts` (taxonomia prin prefixul cel mai lung, GROUP BY, LAG peste anii publicați), cele trei rute API cu sumele ca șiruri de bani, DS-001 (întrebarea jurnalistei, investițiile pe fiecare an, Funcționare vs. Investiții, 4 KPI-uri, cele 7 domenii, semnalele automate, nota despre 2023) și DS-004 (axele domeniu / secțiune / sursă / capitol, tabelul cu variația LAG, notele FEADR/PNRR ca note de subsol), stările de încărcare, eroare și „fără date".
* **Review (PR #8):** 9 constatări, dintre care 3 importante: o eroare 500 posibilă (depășirea unui întreg la variații foarte mari), ratele per locuitor calculate după rotunjire și testele E2E care puteau modifica baza de test locală. Constatările 1–8 au fost corectate, fiecare cu un test care o reproducea întâi.
* **Cod (PR #9):** `npm run db:seed-population` (completează doar o populație goală, nu suprascrie nimic), eticheta „populația rezidentă la Recensământul 2021 (INS, tabelul 1.5.2)" lângă fiecare valoare pe locuitor, fraza de rezumat din hero, nota la soldul negativ, variațiile în culoarea de atenție cu legendă, „sub 0,1%".
* **Teste:** la PR #8, 129 unitare, 65 de integrare și 20 E2E; la PR #9, 137 unitare, 68 de integrare și 23 E2E; toate trecute local și în CI. La PR #9 s-a schimbat o singură aserțiune dintr-un test existent (`formatBasisPoints(5)` devine „sub 0,1%"), cum cerea planul aprobat.
* **Capturi:** DS-001 și DS-004 în light/dark, desktop și mobil 360 px, inclusiv stările „fără date" și „per locuitor"; DS-006 și DS-007 refăcute la 360 px.
* **Git:** branch-urile `feat/dashboard-comparisons` (PR #8) și `feat/population-dashboard-polish` (PR #9), ambele cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Pentru grafice am ales tabele cu bare CSS în loc de ECharts, ca să
  câștig timp; ECharts rămâne pentru treemap (D-002 modificată).
* Pentru subcapitolele care nu existau în anul anterior am decis să apară
  „nou", fără procent, pentru că un procent față de 0 nu are sens (D-019).
* Am construit din mock-urile aprobate, fără elementele scoase din scop,
  în loc să le redesenez; diferențele sunt notate în registry.
* Am cerut ca fiecare ecran să fie verificat și pe mobil (360 px).
* Review-ul a găsit o eroare 500 posibilă (depășirea unui întreg la
  variații foarte mari). Am cerut corectarea tuturor celor 8 probleme,
  fiecare cu un test care o reproduce întâi. Agentul a corectat valoarea
  așteptată într-un test nou scris de el și a spus-o deschis.
* M-am uitat pe site-ul live și am cerut îmbunătățiri: o notă neutră la
  soldul negativ, fără afirmații pe care fișierele nu le susțin; o frază
  de rezumat pe toată perioada 2022–2025; variațiile mari fără roșu, cu
  legendă, pentru că o creștere nu e neapărat ceva rău; „sub 0,1%" la
  procentele foarte mici.
* Populația din INS Tempo cerea cont, așa că am găsit tabelul oficial
  1.5.2 de la Recensământul 2021 pe recensamantromania.ro. Am verificat
  că 4529 e populația întregii comune (satele Șura Mare și Hamba), nu
  doar a satului, pentru că bugetul e al comunei. Am decis să folosesc
  aceeași valoare pentru toți anii, cu eticheta vizibilă (D-020).
* Am uitat să pun link-ul sursei în mesaj; agentul nu l-a inventat și
  mi l-a cerut.
* Agentul a încercat push-ul fără să-i fi cerut explicit; auto mode l-a
  blocat, iar apoi i l-am cerut eu.
* Seed-ul populației pe Neon l-am rulat eu din terminalul meu.


## Sesiunea 10: Ciclul 5 — Explorator, căutare și export CSV
**Data:** 30 noiembrie 2026  
**Context:** Exploratorul de buget DS-002 (`/explorator`) cu treemap ECharts, căutarea DS-003 (`/cautare`) și exportul CSV, cu contractele C-004…C-006 și corecturile din review (PR #11)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: `/code-review` pe diff-ul PR #11.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` pentru exploratorul DS-002 în cele două vederi din Q-006 (funcțională și economică), exportul CSV al selecției curente (Q-004) și căutarea DS-003 în denumirile liniilor, fiecare vedere reproductibilă din URL (PATTERN-004), cu contractele API documentate.
* Mock-ul DS-002 redesenat pornind de la versiunea aprobată, doar cu schimbările necesare, confirmat de mine înainte de cod.
* `/build`, fiecare ecran verificat și pe mobil (360 px); apoi push pe branch, PR, CI și `/code-review`; fără push pe `main`.
* Corectarea tuturor constatărilor din review pe același branch, fiecare cu un test care o reproduce întâi.

### 3. Ce am primit
* **Plan și ledger:** D-021 (suprafața treemap-ului = plățile efectuate, formatul CSV, aria căutării), contractele C-004…C-006 (`/api/explorator`, `/api/explorator/csv`, `/api/cautare`), o notă pe D-002 (ECharts 6.0.0, versiune fixă), pattern candidat PATTERN-010 (schimbările de vedere sunt link-uri care păstrează poziția paginii), confirmări pe Q-004, Q-006, PATTERN-009 și D-015.
* **Design:** mock-ul DS-002 pentru cele două vederi, cu cifrele reale din 2025, antet colorat de înălțime fixă în locul pozelor, „Vezi detaliile” care sare peste nivelurile cu un singur element și tabelul sub treemap; bara de filtre fixă sus, compactă la 360 px.
* **Cod (PR #11):** treemap-ul ECharts (un click selectează dreptunghiul și arată detaliile în panou, selecția rămâne în URL), panoul de detalii, tabelul cu liniile cu plăți 0 sau negative, exportul CSV al nodului curent, căutarea în SQL cu parametru legat și escapat (fără majuscule și diacritice, cel mult 50 de rezultate pe an, potrivirea evidențiată, link spre explorator), seed-ul taxonomiei care completează o notă lipsă fără să suprascrie.
* **Review (PR #11):** 7 constatări, toate corectate, fiecare cu un test scris întâi: link-uri cu `an=0` și export CSV fără date pe pagina goală, contrastul textului pe dreptunghiuri ales pe server, link-ul spre explorator pentru coduri mai adânci decât paragraful, evidențierea pe textul normalizat, totalul anului numărat pe aceleași linii ca domeniile, anunțul scurt al selecției pentru cititoarele de ecran.
* **Teste:** 194 unitare, 82 de integrare și 35 E2E, toate trecute local și în CI; 0 aserțiuni schimbate în testele existente.
* **Capturi:** DS-002 și DS-003 în light/dark, desktop și mobil 360 px; celelalte ecrane refăcute pentru link-urile noi din antet.
* **Git:** branch-ul `feat/explorer-search` (PR #11), cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Nu am confirmat primul mock redesenat pentru explorator: schimbase
  prea mult față de designul meu aprobat. Am cerut să pornească de
  la versiunea aprobată și să schimbe doar strictul necesar.
* Am scos pozele din panoul exploratorului, pentru că nu sunt făcute
  de mine și nu am drepturi pe ele; în locul lor e un antet colorat.
* Am cerut ca antetele colorate să aibă aceeași înălțime, ca un click
  pe dreptunghi să arate detaliile în dreapta în loc să intre direct
  în nivelul următor și ca nivelurile cu un singur element să fie
  sărite.
* Folosind site-ul, am cerut ca bara de filtre să rămână sus la
  scroll și ca pagina să nu mai sară în vârf la schimbarea anului.
* Am ales separatorul ; și virgula zecimală pentru Excel în română,
  dar când am deschis CSV-ul în Excel-ul meu (în engleză) coloanele
  s-au amestecat; am cerut un format care merge în orice Excel.
* Am cerut repararea tuturor celor 7 probleme din review. Testul nou
  de contrast a găsit că albastrul pentru Investiții din designul meu
  aprobat era sub minimul de 4,5:1; am ales o nuanță mai închisă în
  loc de o excepție.
* Seed-ul taxonomiei pe Neon l-am rulat eu din terminalul meu.
* Pe site-ul live am cerut: secțiunea ascunsă complet în vederea
  funcțională, un buton „Înapoi" în explorator și o căutare care
  găsește și cuvintele despărțite în fișier.

---

## Sesiunea 11: Două runde de finisare după verificarea pe live
**Data:** 30 noiembrie 2026  
**Context:** Finisarea după prima verificare pe site-ul live (PR #12) și după a doua (PR #13): CSV-ul pentru orice Excel, tema deschisă implicit, graficele DS-004, bara de filtre fixă, legenda treemap-ului, tabelul de comparații și denumirile scrise doar cu majuscule

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: `/code-review` pe diff-ul PR #12 și pe cel al PR #13.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` pentru șapte finisări după verificarea pe live: un CSV care se deschide pe coloane în orice Excel, secțiunea ascunsă în vederea funcțională, „← Înapoi un nivel”, căutarea cuvintelor despărțite în fișier, comutatoare fixe sus pe `/` și `/comparatii`, tema deschisă implicit cu buton în header și cele două grafice din mock-ul meu pe DS-004.
* `/plan` pentru a doua verificare pe live: bara de filtre care nu se mai mișcă, legenda culorilor din treemap, un tabel de comparații mai ușor de citit și denumirile scrise doar cu majuscule afișate normal.
* `/build` cu testele întâi, fiecare ecran verificat și pe mobil (360 px); push pe branch, PR, CI și `/code-review`; fără push pe `main`.

### 3. Ce am primit
* **Ledger:** D-021, C-005, Q-004 și Q-006 schimbate prin propuneri aprobate; D-022 (tema deschisă implicit, alegerea în cookie-ul `tema`) și D-023 (denumirile cu majuscule afișate normal, extinsă după review cu „Titlul XII …” și PNRR); Q-007 parțial răspunsă; pattern-urile candidate PATTERN-011 (graficele citesc tokenii la schimbarea temei) și PATTERN-012 (fiecare control al barei își păstrează locul).
* **Cod (PR #12):** CSV cu BOM, linia `sep=;`, sume în lei întregi, rata ca procent întreg, cap de tabel ASCII și codurile pe care Excel le-ar transforma în număr sau dată scrise ca `="55.02"`; butonul de temă și tema citită pe server (fără clipire); graficele ECharts pe DS-004 (plățile pe domenii, cu 2023 marcat „lipsă”, și Funcționare vs Investiții), cu tabelele păstrate dedesubt; reparat pe drum: `contrast.ts` nu citea culorile scurte (`#fff`).
* **Cod (PR #13):** bara de filtre cu locuri fixe (An · Vedere · Secțiune · Export CSV), legenda doar cu culorile desenate, tabelul DS-004 cu rânduri alternante și variațiile ca etichete mici, denumirile cu majuscule afișate normal doar pe ecran, umbră pe barele fixe.
* **Review:** la PR #12, codurile care arată ca o dată și tooltip-ul cu valori lipsă; la PR #13, alegerile din bara de filtre centrate în lățimea rezervată; toate reparate cu un test scris întâi.
* **Teste:** la PR #12, 211 unitare, 83 de integrare și 45 E2E; la PR #13, 219 unitare, 83 de integrare și 50 E2E, toate trecute local și în CI.
* **Capturi:** ecranele schimbate în light/dark, desktop și mobil 360 px.
* **Git:** branch-urile `feat/live-polish` (PR #12) și `feat/ui-polish-2` (PR #13), cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Am deschis CSV-ul în Excel-ul meu (în engleză): coloanele erau
  amestecate. După prima corectură, testul în Excel a arătat încă
  două probleme pe care testele automate nu le vedeau: diacriticele
  din capul de tabel stricate și codul 55.02 transformat în număr.
  Review-ul a prins apoi codurile care arată ca o dată în Excel-ul
  în română. Am aprobat soluțiile după ce am verificat fișierele.
* Am ales rata de execuție ca procent întreg în CSV, ca să rămână
  număr în orice Excel.
* Am cerut tema deschisă implicit, cu buton în header și etichetă în
  română, și cele două grafice din mock-ul meu la comparații.
* La a doua verificare pe live am cerut: bara de filtre să nu se mai
  miște la schimbarea vederii, o legendă pentru culorile din treemap,
  un tabel de comparații mai ușor de citit și numele scrise doar cu
  majuscule afișate normal (datele și CSV-ul rămân ca în fișiere).
* Din review am decis ca legenda să arate doar culorile desenate.
  Agentul a ales pragul de 1240 px în loc de 1120 px, cu o măsurătoare
  care arăta de ce; am acceptat.

## Sesiunea 12: Ciclul 6 — Upload cu asistent de mapare și adnotări
**Data:** 30 noiembrie – 1 decembrie 2026  
**Context:** Încărcarea fișierelor XLSX/CSV de către admin în doi pași, cu asistent de mapare a coloanelor și layout-uri salvate (D-024), adnotări pe un nod din explorator, moderate înainte să fie publice (D-025), și corecturile din review (PR #14); D-016 reconfirmată după nota despre `BLOB_STORE_ID` (PR #15)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: trei specialiști (securitate, performanță, SEO) pe diff-ul PR #14.
* Claude (chat), pentru a înțelege pașii și a formula prompturile.

### 2. Ce am cerut
* `/plan` pentru upload-ul cu asistent de mapare (limitele din Q-008, maparea salvată și refolosită) și pentru adnotări cu moderare, cu mock-ul ecranului nou de mapare desenat și confirmat de mine înainte de cod.
* `/build` cu testele întâi, fiecare ecran verificat și pe mobil (360 px); push pe branch, PR, CI și review; fără push pe `main`.
* Peste noapte: corectarea a tot ce ține de corectitudine și securitate din review, restul lăsat pentru decizia mea.

### 3. Ce am primit
* **Plan și ledger:** D-024 (limitele la upload și fluxul în doi pași cu layout-uri salvate), D-025 (adnotări pe un nod, `pending` → `approved` / `rejected`), Q-008 răspunsă, Q-013 (mărimea maximă după dezarhivare, 20 MB, răspunsă), numele CSV în ASCII (D-021, C-005), pattern candidat PATTERN-013 (testul unei Server Action falsificate are o cerere de control).
* **Design:** mock-ul DS-007 pentru „Pasul 2 · Maparea coloanelor”, confirmat fără derulare laterală a paginii și cu erorile doar în română.
* **Cod (PR #14):** limitele în parser (2 MB, 5000 de rânduri, 30 de coloane), `FileStorageService` (disc local, Vercel Blob în producție), upload în doi pași cu previzualizare și layout-uri salvate, adnotări din panoul exploratorului și moderarea lor în `/admin`, mesajele de eroare doar în română (detaliul în engleză merge în logul serverului).
* **Review (PR #14):** securitate (lungimea adnotării numărată ca în PostgreSQL, niciun layout salvat pentru un fișier deja importat, celulele și mărimea după dezarhivare verificate înainte ca SheetJS să citească fișierul), performanță (adnotările filtrate în SQL după nod, coada de moderare limitată la cele mai vechi 50), SEO (link spre fiecare nod din tabel, `<time datetime>`, un singur h1 în `/admin`); toate corectate cu un test scris întâi. Pe drum: textul butoanelor principale în tema întunecată adus la contrast 4,5:1.
* **Stocare:** alegerea Vercel Blob prin OIDC când proiectul are doar `BLOB_STORE_ID`, cu test pe alegerea stocării; nota lui D-016 actualizată (PR #15).
* **Teste:** unitare, de integrare și E2E trecute local și în CI.
* **Git:** branch-urile `feat/upload-annotations` (PR #14) și `chore/confirm-d016` (PR #15), cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Am ales limitele la upload (2 MB, 5000 de rânduri, 30 de coloane),
  acceptarea fișierelor cu diacritice (CSV-ul le scrie fără, site-ul
  le păstrează) și maparea în doi pași, cu previzualizare.
* Am cerut întâi mock-ul pentru ecranul nou de mapare; am cerut ca
  pagina să nu mai aibă derulare laterală și ca erorile să fie
  complet în română.
* Testul de control pentru roluri a arătat că prima lui versiune
  trecea din motivul greșit; agentul l-a refăcut.
* Peste noapte am lăsat instrucțiuni: să repare tot ce ține de
  corectitudine și securitate din review-ul celor 3 specialiști și
  să-mi lase restul; dimineață am decis și restul.
* Vercel nu a creat variabila de token așteptată pentru Blob;
  agentul a adaptat codul la autentificarea prin OIDC, iar eu am
  verificat setarea în Vercel.
* Migrarea pe Neon și store-ul Blob privat le-am făcut eu.
* Am testat pe live: un fișier deja importat e refuzat corect, iar
  o întrebare scrisă de un utilizator apare public doar după ce o
  aprob ca admin.
* Un commit a primit din greșeală și alte fișiere (git add -A);
  l-am lăsat așa și e notat aici.

---

## Sesiunea 13: Pagina /audit și linkul curent din header
**Data:** 1 decembrie 2026  
**Context:** Ciclul 7: pagina publică `/audit` „Metodologie, audit și reconciliere” (DS-005) cu rapoartele reale de reconciliere, descărcarea fișierelor originale prin `FileStorageService` (D-016) și secțiunea din header marcată pe fiecare pagină

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.

### 2. Ce am cerut
* `/plan` pentru `/audit` pornind de la mock-ul aprobat, cu șapte schimbări: fără cifre inventate, harta ca schiță cu surse, „Cum am comparat anii” (PNRR și FEADR), doar fișierele originale (fără JSON și „Open Data”), header-ul real cu „Metodologie”, titluri cu literă mică și secțiunea curentă marcată în header.
* Mock-ul și capturile întâi, apoi oprire până la aprobarea mea.
* `/build` cu testele întâi, ledger, AI_LOG, push, PR și CI; fără merge.

### 3. Ce am primit
* **Constatare înainte de plan:** fișierele publicate fuseseră importate cu `db:import`, care nu le salva în `FileStorageService`, deci pe live nicio descărcare n-ar fi mers. Toate rapoartele reale sunt „Potrivire exactă”, fără diferențe.
* **Ledger:** D-026 (an în URL, fișierele servite după an și tip, `db:import` salvează originalele), tokenul `brand-primary-fixed-active`, nota lui D-016 și Q-009 actualizate, pattern-ul candidat PATTERN-014.
* **Mock:** DS-005 redesenat cu valorile reale ale celor șase fișiere; capturi light/dark, desktop și 360 px.
* **Cod:** pagina `/audit` (rapoarte pe ani, `?an=` pentru un an, „Anul 2023 nu este publicat”, propozițiile despre taxonomie generate din liniile publicate, ce rămâne necategorisit, ghid rapid, descărcări), ruta `/audit/<an>/<cheltuieli|venituri>`, `db:import` care salvează originalele și linkul curent în header pe toate paginile.
* **Teste:** 286 unitare, 115 de integrare și 71 E2E, toate trecute local.

### 4. Ce am făcut cu ea
* Am cerut să nu se ruleze `db:import` pe live (Blob folosește OIDC, nu există token, și ar fi riscat importuri dublate); în schimb reîncarc cele șase fișiere din `/admin`, iar descărcarea găsește fișierul după sha256.
* Am ales ca `?an=` să evidențieze anul pe aceeași pagină și ca un CSV încărcat să fie oferit ca CSV-ul original.
* Am păstrat 37.02.01 (donații și sponsorizări) necategorisit, cum spune pagina; îl notez ca un compromis al taxonomiei în SUBMISSION.
* Am cerut ca sumele din carduri să aibă toate același format (cu „,00”).
* La conflictul dintre „sari peste un fișier după sha256” și PATTERN-005 am ales varianta care păstrează re-parsarea la o versiune nouă a parserului.
* Am observat că pagina /audit din planul de design nu fusese
  construită și am cerut-o; am scos din mock cifrele inventate,
  CUI-ul neverificat și eticheta „Open Data".
* Am verificat pe live descărcarea originalelor după ce le-am urcat
  din /admin, și am cerut bara de ani sticky și butonul „Înapoi".

## Sesiunea 14: Bara de ani lipicioasă pe /audit
**Data:** 1 decembrie 2026  
**Context:** Finisare pe `/audit` (DS-005), în stilul barei lipicioase și al butonului „înapoi” din explorator, fără design nou

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.

### 2. Ce am cerut
* `/plan`: rândul „Anii publicați” devine o bară lipicioasă sub header („Toți anii”, 2022, 2024, 2025, anul curent marcat), butonul „← Înapoi la toți anii” când e ales un an, iar clicul pe un an să nu mai sară pagina în sus.
* Verificare light/dark la 360 și 1440 px, fără scroll lateral, teste E2E, apoi AI_LOG, push, PR și CI; fără merge.

### 3. Ce am primit
* **Plan:** refolosirea barei `SwitchBar` de pe tabloul de bord și comparații și a stilului butonului „← Înapoi un nivel” din explorator (în explorator nu exista un buton „Înapoi la toți anii”).
* **Cod:** bara deasupra rapoartelor, butonul „înapoi” și o componentă mică (`scroll-to-reports.tsx`) care, după navigare, duce pagina la începutul rapoartelor, chiar sub bară, fără `#` în URL.
* **Teste:** 4 teste E2E noi pe `/audit` (bara rămâne vizibilă, anul marcat, „Toți anii” și butonul întorc la toți cei trei ani, 360 px); 286 unitare, 115 de integrare și 74 E2E trecute local.

### 4. Ce am făcut cu ea
* Am aprobat schimbarea testului existent: anul curent e marcat cu `aria-current="page"`, ca în restul barelor, nu cu `"true"`.
* Am schimbat planul: în loc să păstreze poziția de scroll, clicul pe un an, pe „Toți anii” sau pe butonul „înapoi” duce la începutul rapoartelor, fără `#` în URL.
* Am confirmat PATTERN-012 și PATTERN-014, eticheta „Ani” pe mobil și butonul „înapoi” și pentru un an nepublicat.

---

## Sesiunea 15: Ciclul 8 — Corecturi după review-ul întregului proiect
**Data:** 1 decembrie 2026  
**Context:** Review pe tot proiectul cu 4 specialiști (performanță, securitate, SEO/GEO, evaluator de curs) și corecturile alese de mine (PR #18)

### 1. Unealta
* Claude Code (CLI, model Claude Opus 5.5), rulat în repo, cu skill-urile `/plan` și `/build` ale proiectului.
* Pentru review: patru specialiști (performanță, securitate, SEO/GEO, evaluator de curs) pe tot proiectul.

### 2. Ce am cerut
* Un review pe tot proiectul, cu constatările numerotate, apoi `/plan` doar pentru cele alese de mine.
* `/build` cu testele întâi, documentația (README, SCOPE, ARCHITECTURE, API.md, TODO) adusă la zi cu codul, capturile refăcute; push pe branch, PR și CI; fără merge.

### 3. Ce am primit
* **Ledger:** D-027 (ce scot din scop pentru predare; D-012 înlocuită), D-028 (CSV-ul rezultatelor căutării și al comparațiilor), D-029 (titluri și descrieri pe fiecare pagină, canonical, noindex, robots.txt și sitemap.xml), D-030 (pasul 2 al upload-ului ia formatul din originalul salvat, CSV citit doar ca CSV, sesiunile expirate șterse la login), contractele C-007 și C-008, pattern candidat PATTERN-016 (pagina își verifică URL-ul înainte de Suspense, ca `notFound()` să dea un 404 real).
* **Cod (PR #18):** butoanele „Export CSV” pe `/cautare` și `/comparatii`, numele scăpate în tooltip-uri, doar cheile proprii pentru tipurile din `/audit`, metadatele fiecărei pagini, 404 reale și pagina 404 în română, favicon, imaginile prin `next/image` (12 imagini nefolosite șterse), h1-ul exploratorului cu nodul curent.
* **Teste:** unitare, de integrare și E2E trecute local și în CI.
* **Capturi:** ecranele schimbate și DS-008 (pagina 404), light/dark, desktop și mobil.
* **Git:** branch-ul `fix/cycle-8-review` (PR #18), cu CI verde, merge făcut de mine pe GitHub.

### 4. Ce am făcut cu ea
* Am cerut un review pe tot proiectul cu 4 specialiști (performanță,
  securitate, SEO/GEO, evaluator de curs) și am ales ce se repară;
  restul e notat cinstit în SUBMISSION.
* Am scos din scop modul Cetățean/Analitic și editoarele din admin
  (D-027), pentru că nu le cere fișa și nu mai era timp.
* Am verificat capturile înainte de PR.
