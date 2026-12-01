# Open questions — proiect_web1

<!-- graffino-agentic:begin v1 -->
> Unknowns. Work that depends on an open question is out of scope until it is
> answered. Only the user answers; an agent never answers by guessing. An agent may
> write a `Proposed answer` the evidence supports; the question stays
> `investigating` until the user confirms it.
> Answered entries stay, with the answer and date, and usually become a D- or PATTERN-.
<!-- graffino-agentic:end -->

## Index
- Q-001 · What technology stack, frameworks, and requirements apply to this project? · _answered_
- Q-002 · Care sunt valorile oficiale INS (populație și IPC) pentru Comuna Șura Mare pe anii 2022, 2024, 2025?
- Q-003 · Cum sunt stocate fișierele originale încărcate pentru audit (Object storage vs. sistem de fișiere local)? · _answered_
- Q-004 · Care este formatul și granularitatea exportului CSV din explorator? · _answered_
- Q-005 · Cum gestionăm eventualele encoding-uri non-UTF-8 sau denumiri fragmentate la importul de fișiere noi? · _answered_
- Q-006 · Ce ierarhie folosește treemap-ul, dat fiind că datele nu încrucișează Subcapitol × Titlu? · _answered_
- Q-007 · Cum lipim fragmentele de denumire care se termină cu cratimă?
- Q-008 · Ce limite aplică parserul fișierelor încărcate prin upload? · _answered_
- Q-009 · Ce trebuie să garanteze ruta de publicare a unui import?
- Q-010 · Care sunt sursa exactă (URL) și licența datelor bugetare? · _answered_
- Q-011 · Ce limită de încercări aplicăm la login, înregistrare și resetare?
- Q-012 · Spunem la înregistrare că emailul are deja cont?
- Q-013 · Ce mărime decomprimată maximă acceptăm pentru foile unui XLSX încărcat? · _answered_

---

## Q-001 · What technology stack, frameworks, and requirements apply to this project?
- **Status:** answered
- **Date:** 2026-11-19
- **Blocks:** Setting up project dependencies, build tools, linting, and automated tests in AGENTS.md section 2.
- **Who answers:** Repository owner / course instructor requirements.
- **Answer:** Node.js + TypeScript cu Next.js (App Router, Server Actions/Route Handlers, parsare XLSX server-side via `xlsx`/SheetJS), Tailwind CSS (stilizat cu tokeni din docs/design/DESIGN.md, Light/Dark mode, URL state via searchParams), PostgreSQL 16 (Docker) cu `pg` / Drizzle ORM (interogări SQL native cu GROUP BY, CTE, LAG()), sume monetare stocate exact ca BIGINT (bani) sau NUMERIC(15,2), Apache ECharts (echarts-for-react) pentru treemap/sunburst și evoluție, Vitest + Playwright pentru testare automată.

## Q-002 · Care sunt valorile oficiale INS (populație și IPC) pentru Comuna Șura Mare pe anii 2022, 2024, 2025?
- **Status:** open
- **Blocks:** Calculele exacte per capita și ajustarea la inflație în interfață.
- **Who answers:** Utilizatorul / INS Tempo Online.
- **Proposed answer:** Preluarea populației după domiciliu/rezidență din INS Tempo Online pentru Comuna Șura Mare și a indicelui prețurilor de consum (IPC) pentru 2022, 2024, 2025; stocate în tabelul `locality_stats`, introduse de utilizator din INS Tempo Online. IPC: media anuală, cu sumele aduse la prețurile din 2025 (D-011). Nu se folosesc valori estimative sau inventate: până la introducere tabelul rămâne gol, iar calculele per capita și ajustarea la inflație nu se afișează.
- **Partly answered (2026-11-30):** Population: 4529, the resident population at Census 2021 (INS, table 1.5.2, as of 1 December 2021), used for every published year until annual INS data (D-020; source in DATA.md §1). Still open: the annual average CPI series (inflation adjustment stays hidden).
- **Confirmed:** 2026-12-01

## Q-003 · Cum sunt stocate fișierele originale încărcate pentru audit (Object storage vs. sistem de fișiere local)?
- **Status:** answered
- **Date:** 2026-11-19
- **Blocks:** Configurarea stocării pentru fișierele originale încărcate de administrator.
- **Who answers:** Arhitectura aplicației / Dezvoltator.
- **Proposed answer:** În mediul local / Docker, stocăm fișierele originale într-un volum dedicat pe disc (`uploads/original_files/`), expus securizat prin ruta `/audit` pentru descărcare, cu o abstractizare de interfață `FileStorageService` ce permite trecerea la un bucket compatibil S3 (MinIO, AWS S3) în producție.
- **Answer:** Volum local persistent în Docker (`uploads/original_files/`), servit prin `/audit`, accesat prin interfața `FileStorageService`. Înregistrat ca decizia D-005.

## Q-004 · Care este formatul și granularitatea exportului CSV din explorator?
- **Status:** answered
- **Date:** 2026-11-26
- **Blocks:** Implementarea endpoint-ului de descărcare CSV din ecranul `/explorator`.
- **Who answers:** Utilizatorul / Cerințele de raportare civică.
- **Proposed answer:** Exportul CSV reflectă selecția curentă a utilizatorului (anul selectat, filtrele de Funcționare/Dezvoltare, capitolele filtrate), conținând coloanele: An, Cod Capitol, Denumire, Titlu Economic, Sumă Aprobată, Sumă Executată, Procent Execuție.
- **Answer:** The proposed answer is confirmed (user, 2026-11-26): the export reflects the current selection, with the columns An, Cod Capitol, Denumire, Titlu Economic, Sumă Aprobată, Sumă Executată, Procent Execuție. CSV only (D-014).
- **Format (user, 2026-11-30, plan "Polish after the live check", replaces the format of the plan "Explorer and search"):** one row per detail line under the explorer's current node; UTF-8 with BOM, first line `sep=;`, separator `;`, CRLF; amounts as whole lei without decimals; execution rate as a whole percent, rounded; ASCII header (`Suma Aprobata`, `Suma Executata`, `Procent Executie`); a code with no dot or one dot, or shaped like a date (`20.01.30`), as `="<code>"`; file name `buget-sura-mare-<an>-<view>-<cod>.csv` (D-021).
- **Confirmed:** 2026-11-30

## Q-005 · Cum gestionăm eventualele encoding-uri non-UTF-8 sau denumiri fragmentate la importul de fișiere noi?
- **Status:** answered
- **Date:** 2026-11-25
- **Blocks:** Robustetea modulului de upload și parsare din panoul de administrare.
- **Who answers:** Dezvoltator / Fișierele sursă furnizate.
- **Proposed answer:** Parserul server-side forțează normalizarea stringurilor la UTF-8 (NFC) și aplică concatenarea automată cu eliminarea spațiilor multiple pentru rândurile consecutive fără cod bugetar.
- **Answer:** Doar UTF-8. Un fișier CSV care nu este UTF-8 valid este respins cu eroare; nu se ghicește encoding-ul. Denumirile fragmentate se tratează conform DATA.md §4.2 regula 3.

## Q-006 · Ce ierarhie folosește treemap-ul, dat fiind că datele nu încrucișează Subcapitol × Titlu?
- **Status:** answered
- **Date:** 2026-11-25
- **Blocks:** Ierarhia treemap-ului din DS-002 (`/explorator`) și comutatorul Funcționare/Investiții; SCOPE.md §3 și §6 („Capitol → Subcapitol → Titlu”).
- **Who answers:** Utilizatorul.
- **Evidence:** În cele 3 fișiere de cheltuieli, blocul funcțional are Capitol → Subcapitol → Paragraf fără titluri economice, iar blocul mixt are Capitol × Titlu/Articol/Alineat fără subcapitole (0 rânduri cu subcapitol sau paragraf în blocul mixt, verificat 2026-11-25).
- **Proposed answer:** Două vederi separate: funcțională (Capitol → Subcapitol → Paragraf) și economică (Capitol → Titlu → Articol). Detalii în propunerea din sesiunea 2026-11-25.
- **Answer:** Exploratorul are două vederi, salvate în URL (`?view=`): `functional` (Domeniu → Capitol → Subcapitol → Paragraf, blocul funcțional) și `economic` (Capitol → Titlu → Articol, blocul mixt). Comutatorul Funcționare/Investiții funcționează doar în vederea economică; în vederea funcțională nu este afișat deloc (schimbat de utilizator 2026-11-30, planul „Polish after the live check”; înainte: dezactivat, cu explicație text). Vederea economică afișează o notă: `70.02.05` nu poate fi separat de `70.02`. Actualizarea mock-ului DS-002 este un pas separat. Aprobat 2026-11-25.
- **Confirmed:** 2026-11-30

## Q-007 · Cum lipim fragmentele de denumire care se termină cu cratimă?
- **Status:** open
- **Date:** 2026-11-25
- **Blocks:** Afișarea corectă a denumirilor lungi (căutare DS-003, explorator DS-002). Nu afectează sumele sau reconcilierea.
- **Who answers:** Utilizatorul.
- **Evidence:** Regula 3 (DATA.md §4.2) lipește fragmentele cu un spațiu. Rezultă `cheltuie- lilor`, `dezvol- tare`, `intercomuni- tare` (cuvinte despărțite la capăt de rând), dar și `administrativ- teritoriale` (cratimă reală). O regulă automată nu le poate deosebi pe toate fără un dicționar.
- **Partly answered (2026-11-30, plan "Polish after the live check"):** search (DS-003, C-006) also matches a name with `"- "` removed, so „dezvoltare” finds „dezvol- tare”; the names are shown as in the file. Still open: joining the fragments for display.
- **Confirmed:** 2026-11-30

## Q-008 · Ce limite aplică parserul fișierelor încărcate prin upload?
- **Status:** answered
- **Date:** 2026-11-25
- **Blocks:** Planul de upload din panoul de administrare (DS-007). **Cerință obligatorie pentru acel plan**, amânată din review-ul PR #1 (constatarea 1).
- **Who answers:** Utilizatorul (valorile limitelor).
- **Evidence:** `src/lib/budget/parse.ts:100,106`: `XLSX.read` fără limite și `sheet_to_json` cu `blankrows`/`defval` construiesc matricea după intervalul declarat (`!ref`), nu după celulele reale. Un XLSX de 15,8 KB cu `!ref A1:CV200000` a cerut 22 s și 356 MB (măsurat în review). `XLSX.read` acceptă și alte formate (HTML, SYLK) când se așteaptă XLSX. `markLeaves` (`parse.ts:277`) și `directChildren`/`topLevel` (`reconcile.ts:51,57`) sunt O(n²).
- **Required in the upload plan:** limită de mărime a fișierului; limitarea intervalului citit (`sheetRows` și verificarea `decode_range` față de un maxim de rânduri și coloane); citirea doar a coloanelor folosite de layout; un maxim de linii înainte de reconciliere; verificarea semnăturii ZIP (`PK\x03\x04`) pentru XLSX. Valorile exacte le stabilește utilizatorul. Tot în planul de upload (decis 2026-11-26): layout-urile asistentului de mapare se salvează cu nume și se refolosesc la importurile următoare (tabel nou). Tot în planul de upload (decis de utilizator 2026-11-30, review-ul PR #12): denumirile cu diacritice dintr-un fișier încărcat se verifică sau se transliterează pentru CSV, pentru că Excel ignoră BOM-ul după `sep=;` și capul de tabel ASCII al CSV-ului (D-021) se bazează pe faptul că cele 6 fișiere de azi au doar denumiri ASCII.
- **Answer:** Limits 2 MB, ZIP signature for XLSX, declared range ≤ 5000 rows × 30 columns, only the layout's columns read, ≤ 5000 lines; two-step upload with saved named layouts; names with diacritics accepted and transliterated in the CSV only (user, 2026-11-30, plan "Upload with mapping assistant"). Recorded as D-024 and the D-021 change.
- **Confirmed:** 2026-11-30

## Q-009 · Ce trebuie să garanteze ruta de publicare a unui import?
- **Status:** open
- **Date:** 2026-11-25
- **Blocks:** Ruta de publicare din panoul de administrare (DS-007). **Cerință obligatorie pentru acea rută**, amânată din review-ul PR #1 (constatarea 7).
- **Who answers:** Utilizatorul.
- **Evidence:** `import_batches_publication_gate_check` (`src/db/schema.ts`) se bazează pe `reconciliation_status`, o coloană care poate fi scrisă oricând: un `UPDATE ... SET status='published', reconciliation_status='exact_match'` trece de poartă.
- **Required in the publication route:** ruta nu acceptă niciodată `reconciliation_status` de la client; îl scrie doar importul. Variantă de discutat în plan: un trigger care refuză modificarea `reconciliation_status` după ce `reconciled_at` este setat.
- **Also required (decided 2026-11-26):** fiecare diferență de reconciliere primește automat un tip de explicație posibilă (rând de total dublat, subcapitol lipsă, sumă negativă), afișat adminului și pe `/audit`, cum cere fișa P09.
- **Partly answered (2026-11-29):** the publication route (`publishBatch`, `src/db/publish.ts`) reads `reconciliation_status` only from the database and the form carries only the batch id and the justification; every non-zero difference gets an explanation type at import, shown in `/admin` (D-018). Since 2026-12-01 the types are also shown on `/audit` (DS-005, D-026), next to the admin's justification and date. Still open: the trigger variant.
- **Confirmed:** 2026-12-01

## Q-010 · Care sunt sursa exactă (URL) și licența datelor bugetare?
- **Status:** answered
- **Date:** 2026-11-25
- **Blocks:** Citarea sursei și licenței pe paginile publice și în datele structurate (schema.org `Dataset`: `url`/`isBasedOn`, `license`); constatarea 6 din review-ul PR #1.
- **Who answers:** Utilizatorul (le completează în DATA.md §1).
- **Evidence:** DATA.md §1 numește site-ul Primăriei Șura Mare, dar fără URL-ul documentelor și fără licență. Nici `docs/brief.md`, nici `docs/SCOPE.md` nu numesc o licență. `import_batches` păstrează doar `source_filename`.
- **Answer:** Completate de utilizator în DATA.md §1 (URL-ul secțiunii de documente financiare, data colectării și situația licenței), 2026-11-25.
- **Confirmed:** 2026-12-01

## Q-011 · Ce limită de încercări aplicăm la login, înregistrare și resetare?
- **Status:** open
- **Date:** 2026-11-29
- **Blocks:** Protecția contului de admin și a resurselor Vercel/Neon după deploy (D-015).
- **Who answers:** Utilizatorul.
- **Evidence:** Review-ul de securitate al PR #4 (constatarea 2): `src/app/auth-actions.ts` nu limitează încercările nici pe IP, nici pe cont. Fiecare încercare costă ~350 ms de bcrypt pe server, iar pool-ul web are `max: 3` (`src/server/db.ts`). Riscuri: ghicirea online a parolei de admin, conturi create în masă, consumarea resurselor.
- **To decide:** dacă limităm, pe ce cheie (IP, email, ambele), câte încercări în ce interval, ce vede utilizatorul când e blocat și unde ținem contoarele (tabel PostgreSQL sau un serviciu extern, care ar fi o dependență nouă).
- **Confirmed:** 2026-11-30

## Q-012 · Spunem la înregistrare că emailul are deja cont?
- **Status:** open
- **Date:** 2026-11-29
- **Blocks:** Mesajul de eroare la înregistrare (DS-006).
- **Who answers:** Utilizatorul.
- **Evidence:** Review-ul de securitate al PR #4 (constatarea 3): mesajul „Există deja un cont cu acest email.” (`src/app/auth-actions.ts`) permite oricui să afle dacă o adresă are cont. Loginul nu are această problemă (același mesaj și aceeași durată pentru email necunoscut și parolă greșită). Fără trimitere de email (SMTP în afara ariei, D-013), un mesaj neutru ar lăsa un utilizator real fără explicație.

## Q-013 · Ce mărime decomprimată maximă acceptăm pentru foile unui XLSX încărcat?
- **Status:** answered
- **Date:** 2026-12-01
- **Blocks:** Protecția completă a upload-ului (D-024) împotriva unui XLSX „bombă ZIP”.
- **Who answers:** Utilizatorul (valoarea).
- **Evidence:** Review-ul de performanță și securitate al PR #14: SheetJS citește toate celulele înainte de verificarea intervalului declarat; un XLSX de 138 KB a cerut 19,8 s și 1,1 GB. Reparat pe PR #14: celulele foilor se numără în timpul decomprimării și fișierul e refuzat peste 5000 × 30 de celule (`src/lib/budget/xlsx-cells.ts`, valoare derivată din D-024). Rămâne neacoperit: puține celule, dar cu texte uriașe (în foaie sau în `xl/sharedStrings.xml`), care se decomprimă la sute de MB dintr-un fișier sub 2 MB. Cele 6 fișiere reale: foaia are cel mult 284 KB decomprimată, `sharedStrings.xml` cel mult 11 KB.
- **Proposed answer:** O limită pe mărimea decomprimată a tuturor părților XML ale registrului, verificată din directorul ZIP și apoi în timpul decomprimării (directorul poate minți), de exemplu 20 MB (de ~70 de ori cea mai mare foaie reală). Valoarea o alege utilizatorul.
- **Answer (user, 2026-12-01):** 20 MB pentru toate părțile registrului, împreună. Implementat în `src/lib/budget/xlsx-cells.ts` (`MAX_UNZIPPED_BYTES` din `parse.ts`): suma mărimilor din directorul ZIP, apoi numărarea octeților la decomprimare. Se numără toate părțile, nu doar cele XML, pentru că SheetJS le decomprimă pe toate (singura parte ne-XML din fișierele reale are 1,1 KB).
