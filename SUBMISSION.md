# SUBMISSION · P09 · Horga Antonia
- Live URL: https://proiect-web1.vercel.app
- Repo: https://github.com/AntoniaHorga/proiect_web1
- Conturi de test: admin: evaluator.admin@example.com / ADMINsuramare · utilizator: evaluator.user@example.com / BUGETsuramare

- Video demo: <completez eu>
- Rulare locală: docker compose up (vezi README)
- Comanda de teste: npm test (unitare); `npm run test:db` (integrare, pe o bază `*_test`) și `npm run test:e2e` (Playwright, după `npm run build`)
- Interlocutor / dataset: Nițu Laura, jurnalist local (Sibiu, Șura Mare, Hamba), interviu față în față pe 16 noiembrie 2026 ([INTERVIEW.md](INTERVIEW.md)). Date: execuția bugetară a Comunei Șura Mare de pe site-ul primăriei (secțiunea „Documente și informații financiare”), 6 fișiere (cheltuieli și venituri pe 2022, 2024, 2025), plus populația de la Recensământul 2021, INS tabelul 1.5.2 ([DATA.md](DATA.md)).
- Variabile:
  1. **Localitatea și anii:** Comuna Șura Mare, județul Sibiu; 2022, 2024, 2025. 2023 nu este publicat pe site și apare ca an lipsă, fără estimări; 2024 se compară cu 2022 („față de 2022”, D-010, D-019).
  2. **Taxonomia comună** (D-009, D-018, [docs/SCOPE.md](docs/SCOPE.md) §2.2), pe trei axe:
     - **Secțiune:** Funcționare vs Investiții, după titlul economic.
     - **Domeniu:** 7 domenii, după capitolul funcțional.
     - **Sursă de venit:** taxe și venituri proprii locale, sume de la bugetul de stat, fonduri europene.

     Maparea depinde de an, iar prefixul cel mai lung câștigă. Compromisuri:
     - Capitolele mutate între ani sunt mapate pe aceeași categorie, cu nota vizibilă: FEADR (`48.02.04` în 2024, `45.02.53` în 2025) și PNRR (`42.02.88`, `42.02.89` în 2024, `43.02.49` în 2025). PNRR e numărat la „Fonduri Europene”, cu nota că banii vin de la UE prin bugetul de stat.
     - `37.02` (transferuri între secțiuni, care se anulează) rămâne necategorisit, deci și `37.02.01` (donații și sponsorizări) rămâne necategorisit; `/audit` spune asta în „Ce rămâne necategorisit și de ce”.
     - `11.02` (sume din TVA) merge la bugetul de stat, nu la taxele locale; `39.02` (valorificarea unor bunuri ale comunei) merge la taxe și venituri proprii locale.
     - `70.02.05` (alimentare cu apă) merge la „Apă, Canalizare și Mediu”, iar restul `70.02` la „Iluminat Public și Dezvoltare Locală”. În vederea economică `70.02.05` nu poate fi separat de `70.02`, pentru că blocul mixt nu are subcapitole (Q-006).
     - La cheltuieli, titlul 84 și titlurile agregate 01, 70, 79 rămân necategorisite.
     - Investițiile sunt urmărite la nivel de subcapitol, pentru că fișierele nu au coduri de proiect (D-010).
  3. **Întrebarea jurnalistului, pe pagina principală (`/`):** „Cum au evoluat investițiile în comuna Șura Mare în perioada 2022–2025 și câți dintre banii alocați au fost cheltuiți efectiv?”. Pagina are investițiile prevăzute și plătite pe fiecare an, cu rata de execuție, Funcționare vs Investiții, 4 KPI-uri, cele 7 domenii și semnalele automate (variații peste +30% și +50%, execuție 0% sau sub 10%).
- Teste E2E sărite: cele 6 teste din `tests/e2e/screens.spec.ts` sunt generatoarele de capturi de ecran (DS-001 … DS-008, light/dark, desktop și mobil). Sunt sărite în `npm run test:e2e` (`tests/e2e/screens.spec.ts:10`) și rulează doar cu `npm run screenshots`.

## Self-check Definition of Done
| Item DoD | Status | Dovadă |
|---|---|---|
| Minim 3 ani reali importați pe live, cu rapoarte de reconciliere acceptate | OK | https://proiect-web1.vercel.app/audit: 6 rapoarte (cheltuieli și venituri 2022, 2024, 2025), toate „Potrivire exactă”, publicate de admin din `/admin`. `GET /api/sinteza?an=2022`, `?an=2024`, `?an=2025` → 200; `?an=2023` → 404 (verificat pe live pe 1 decembrie 2026). Poarta de publicare: `src/db/publish.ts:31` (`publishBatch`), `src/lib/budget/reconcile.ts:146` (`canPublish`). Teste: `tests/integration/publish.test.ts` „publishes an exact match without a justification”, „refuses a discrepancy without a justification of at least 20 characters”, „cannot be tricked by a client-sent status: the database status decides”; `tests/e2e/audit.spec.ts` „/audit shows the real reconciliation reports, the year sentences and only the files”. Cele 6 fișiere nu au diferențe, deci pe live nu a fost nevoie de un motiv. |
| Comparația an / an funcționează inclusiv pentru capitole redenumite (teste pe mapare) | OK | Comparația este în SQL, cu `LAG() OVER` peste anii publicați: `src/db/budget-queries.ts:186`. Teste pe mapare: `tests/unit/taxonomy.test.ts` „reports FEADR under 48.02.04 in 2024 and also under 45.02.53 in 2025”, „reports PNRR under 42.02.88 in 2024 and also under 43.02.49 in 2025”; `tests/integration/budget-queries.test.ts` „keeps moved chapters comparable and shows the FEADR / PNRR notes only in the year they matched”; `tests/integration/audit-queries.test.ts` „2025: PNRR under 43.02.49 and FEADR under 45.02.53 matched with their notes; 37.02.01 uncategorized”; `tests/e2e/budget.spec.ts` „/comparatii?axa=sursa shows Fonduri Europene with the moved-chapter note”. Endpoint: `GET /api/comparatii?axa=sursa`. |
| Cererea 544 (dacă a fost cazul) și răspunsul sunt în DATA.md | OK (nu a fost cazul) | Cei 3 ani ceruți de fișă (2022, 2024, 2025) sunt publici pe site-ul primăriei (DATA.md:5-6), deci nu a fost nevoie de o cerere pe Legea 544/2001 (DATA.md:50). 2023 nu e publicat și nu a fost cerut; apare ca an lipsă (vezi „Ce nu am terminat"). |
| Pagina principală răspunde la întrebarea reală a interlocutorului tău | OK | Întrebarea: `INTERVIEW.md:11`; afișată pe `/`: `src/app/(buget)/page.tsx:77`. Endpoint-uri: `GET /api/sinteza`, `GET /api/semnale`. Teste: `tests/e2e/budget.spec.ts` „/?an=2024 reproduces the 2024 dashboard”, „/ explains a negative balance and sums up the investments of every year”, „GET /api/semnale compares 2024 with 2022”. |
| Orice vizualizare are un URL care o reproduce | OK | Starea este în URL: anul (`?an=`), vederea și nodul din explorator (`?view=`, `domeniu`, `cod`, `titlu`, `sectiune`, `sel`), axa și unitatea din comparații (`?axa=`, `?unitate=`), căutarea (`?q=`) și anul pe `/audit`. Teste: `tests/unit/view-params.test.ts` (`readYear`, `readAxis`, `readUnit`, `readExplorerParams`, `readQuery`); `tests/e2e/explorer.spec.ts` „drills down through the table and the panel; every level is its own URL”; `tests/e2e/budget.spec.ts` „/?an=2024 reproduces the 2024 dashboard”; `tests/e2e/audit.spec.ts` „/audit?an=2024 focuses 2024; ?an=2023 says it is not published and lists the published years”; `tests/e2e/seo.spec.ts` „every public page has its own title, a description, a canonical URL and Open Graph”. Tema (deschisă sau întunecată) este într-un cookie, nu în URL (D-022). |

## Ce nu am terminat și de ce
- **Ajustarea la inflație: PARTIAL.** Indicele prețurilor de consum (IPC) de la INS nu este introdus (Q-002, deschisă), deci vederea ajustată nu este afișată (D-011). Valorile per locuitor folosesc aceeași populație, cea de la Recensământul 2021 (4529), pentru toți anii (D-020), până la date anuale INS.
- **Nicio limită de încercări** la login, înregistrare și adnotări (Q-011, deschisă).
- **Înregistrarea spune că un email are deja cont** (Q-012, deschisă).
- **Fără cache de date:** fiecare pagină face 10–13 interogări pe un pool de 3 conexiuni. Exploratorul recalculează totalurile anului pentru fiecare nivel, CSV și adnotare.
- **Scoase din scop pentru predare (D-027):**
  - modul Cetățean / Analitic;
  - editorul mapărilor taxonomiei din `/admin` (mapările vin doar din `npm run db:seed-taxonomy`);
  - editorul populației și al IPC (`locality_stats`);
  - exportul PNG/SVG al graficelor (datele se exportă în CSV);
  - starea „Respinge fișierul” pentru un import.
- **Streaming (review #13):** datele fiecărei pagini publice vin printr-un Suspense. În HTML-ul inițial apare întâi scheletul de încărcare, iar conținutul vine după el, într-un bloc ascuns pe care un script îl pune la locul lui; fără JavaScript rămâne scheletul.
- **Nicio cerere pe Legea 544/2001:** nu am cerut anul 2023, care rămâne afișat ca an lipsă.
- **Un import fără diferențe (potrivire exactă sau la rotunjire, ±1 leu) se publică fără motiv** (D-004); motivul de cel puțin 20 de caractere se cere doar pentru o discrepanță.
- **Trigger-ul din baza de date** care ar refuza schimbarea `reconciliation_status` după reconciliere (Q-009) nu este făcut; ruta de publicare citește statusul doar din baza de date și nu îl primește de la client.
- **Denumirile despărțite cu cratimă** în fișier (`cheltuie- lilor` vs `administrativ- teritoriale`) nu sunt lipite (Q-007, deschisă).
- **Un CSV prea lat** este refuzat în timp ce e citit (D-030), dar textul lui este decodat întreg înainte.
- **Fără date structurate JSON-LD** pe pagini.
- **Fotografiile de pe pagina principală și de la login/înregistrare**
  (`public/images/sura_mare_de_sus.jpg`, `public/images/primarie.jpg`)
  nu sunt făcute de mine; sursa și licența lor nu sunt confirmate.

## Cum verifici twist-ul în 2 minute
1. https://proiect-web1.vercel.app/audit → „Rapoarte de reconciliere”: pentru fiecare an și fiecare fișier (cheltuieli, venituri), totalul general raportat în fișier, totalul calculat din liniile importate și diferența; toate 6 sunt „Potrivire exactă”. Verificările pe capitole se fac la import (`src/lib/budget/reconcile.ts`, test „reports a parent that does not match its children as a discrepancy”), iar o diferență primește un tip de explicație: rotunjire, rând de total dublat, sumă negativă, subcapitol lipsă sau neexplicată (`tests/unit/reconcile.test.ts`, „possible explanation of a difference (D-018)”).
2. Aceeași pagină → „Descarcă fișierele”: fișierul original al fiecărui an, de exemplu https://proiect-web1.vercel.app/audit/2025/cheltuieli (`cheltuieli2025.xlsx`, octet cu octet, `tests/e2e/audit.spec.ts` „downloads the original cheltuieli2025.xlsx, byte for byte”).
3. Aceeași pagină → „Cum am comparat anii”: propozițiile generate din liniile publicate, de exemplu „În 2024, FEADR era raportat sub 48.02.04…” și PNRR sub `42.02.88` / `43.02.49`. Secțiunea „Ce rămâne necategorisit și de ce” arată `37.02` și `37.02.01`.
4. https://proiect-web1.vercel.app/comparatii?axa=sursa → „Fonduri Europene” pe 2022, 2024, 2025, cu variația an/an calculată cu `LAG()` (2024 față de 2022) și notele FEADR / PNRR în anii în care se aplică. https://proiect-web1.vercel.app/comparatii?axa=capitol arată aceleași sume pe capitolele din fișiere.
5. Poarta de publicare: `npm run test:db` rulează `tests/integration/publish.test.ts` (o discrepanță fără un motiv de cel puțin 20 de caractere nu se publică; statusul trimis de client este ignorat).
