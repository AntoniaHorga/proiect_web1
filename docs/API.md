# Data API

Read-only REST endpoints (Next.js Route Handlers) over the **published** budget data. Each one
is a provided contract in `docs/agents/CONTRACTS.md` (C-001…C-008). The screens DS-001 (`/`),
DS-002 (`/explorator`), DS-003 (`/cautare`) and DS-004 (`/comparatii`) call the same functions
(`src/db/budget-queries.ts`, `src/db/explorer-queries.ts`) directly.

This is a data interface, not a user-facing export: the export for users is CSV only (D-014),
C-005, C-007 and C-008 below.
The endpoints are public (visitor role), like the screens.

## Common rules

| Rule | Value |
|---|---|
| Format | `application/json; charset=utf-8` |
| Amounts | strings of **bani**, exact (1 leu = 100 bani, D-007), e.g. `"2194027900"` = 21.940.279 lei |
| Rates, shares, variations | integers in **basis points** (1/100 of a percent), e.g. `4550` = 45,50%; `null` when the base is 0 |
| Years | only years with both an expense and a revenue batch published; the default is the latest (D-019) |
| Year over year | against the previous published year (2024 → 2022, `fataDeAn: 2022`); a key missing in a year counts as 0 (D-019) |
| Taxonomy | longest code prefix valid in the year; no match → `necategorisit` (D-009, D-018) |

**Errors**

| Status | Body | When |
|---|---|---|
| 400 | `{ "error": "parametru_invalid", "parametru": "an" }` | a parameter has a value not listed below |
| 404 | `{ "error": "an_nepublicat" }` | the year has no published data |
| 400 | `{ "error": "populatie_lipsa" }` | `unitate=per-locuitor` while a published year has no population (C-003) |
| 404 | `{ "error": "nivel_inexistent" }` | the explorer node is not in the year, or has nothing below it (C-004, C-005) |
| 500 | `{ "error": "eroare_interna" }` | an unexpected server error (for example, the database is unreachable); details go only to the server log |

## C-001 · `GET /api/sinteza?an=2025`

| Parameter | Values | Default |
|---|---|---|
| `an` | four digits | latest published year |

Values from the published 2025 files:

```jsonc
{
  "an": 2025,
  "aniPublicati": [2022, 2024, 2025],
  "kpi": {
    "bugetAprobat": "4825849000",          // credite bugetare definitive (functional detail lines)
    "plati": "2194027900",                 // plăți efectuate
    "platiPeSectiune": [KeyRow],           // Funcționare / Investiții (titlu, economic summary block)
    "incasari": "2078296100",              // încasări realizate, 37.02 included (D-019)
    "incasariPeSursa": [KeyRow],           // the 3 sources + necategorisit
    "sold": "-115731800",                  // Sold (încasări − plăți), D-011
    "rataExecutieCheltuieli": 4546,
    "rataExecutieVenituri": 4425
  },
  "perLocuitor": null,                     // or { "populatie": …, "sursa": "…", "plati": "…" } when locality_stats has the year
  "domenii": [KeyRow],                     // payments on the 7 domains (+ necategorisit), largest first
  "investitii": [KeyRow]                   // Investiții in every published year, oldest first
}
```

`KeyRow`: `{ cheie, denumire, an, aprobat, realizat, rataExecutie, pondere, variatie, fataDeAn, note[] }`.
`aprobat`/`realizat` are credite definitive / plăți for expenses and prevederi definitive /
încasări for revenues. `pondere` is the share of the year's total `realizat`.

## C-002 · `GET /api/semnale?an=2025`

Automatic signals per functional subchapter, on payments (D-010, D-019). Same `an` parameter.

```jsonc
{
  "an": 2025,
  "fataDeAn": 2024,                        // null for the first published year
  "variatii": [{
    "cod": "65.02.04", "denumire": "Invatamant secundar",
    "nivel": "majora",                     // "majora" > +50%, "atentie" > +30%, "nou" = 0 → more than 0
    "platiAnterior": "33048600", "plati": "337308500", "diferenta": "304259900",
    "variatie": 92063                      // null for "nou"
  }],
  "executieScazuta": [{
    "cod": "83.02.03", "denumire": "…",
    "nivel": "zero",                       // "zero" = 0%, "sub10" = under 10%; only when credite > 0
    "credite": "…", "plati": "0", "rataExecutie": 0
  }]
}
```

## C-003 · `GET /api/comparatii?axa=domeniu&unitate=lei`

| Parameter | Values | Default |
|---|---|---|
| `axa` | `domeniu` (7 domains), `sectiune` (Funcționare / Investiții), `sursa` (revenue sources), `capitol` (functional chapter, e.g. `65.02`) | `domeniu` |
| `unitate` | `lei`, `per-locuitor` (amounts divided by the year's population, rounded to the ban) | `lei` |

```jsonc
{
  "axa": "sursa", "unitate": "lei",
  "ani": [2022, 2024, 2025],
  "totaluri": [YearValue],                 // payments (încasări for axa=sursa) per year
  "randuri": [{
    "cheie": "fonduri_europene", "denumire": "Fonduri Europene",
    "ani": [{
      "an": 2025, "aprobat": "…", "realizat": "…", "rataExecutie": …, "pondere": …,
      "variatie": …, "fataDeAn": 2024,
      "note": ["În 2025, FEADR este raportat și sub 45.02.53 (cadrul 2023–2027), pe lângă 48.02.04 (cadrul 2014–2020)."]
    }]
  }]
}
```

`note[]` holds the notes of the taxonomy mappings that matched lines of that key in that year:
this is how the moved chapters (FEADR 48.02.04 → 45.02.53, PNRR 42.02.88 → 43.02.49) stay
comparable and explained.

## C-004 · `GET /api/explorator?an=2025&view=functional&domeniu=educatie_cultura&cod=65.02`

One level of the explorer (DS-002), in one of the two Q-006 views. Expenses only, payments
(`plati_efectuate`) and credite bugetare definitive, from the detail lines of the published
batch of the year (D-011).

| Parameter | Values | Default |
|---|---|---|
| `an` | four digits | latest published year |
| `view` | `functional` (Domeniu → Capitol → Subcapitol → Paragraf, functional block), `economic` (Capitol → Titlu → Articol, mixed block) | `functional` |
| `domeniu` | a domain key (`functional` only); required with `cod` | root |
| `cod` | `functional`: a chapter or subchapter (`65.02`, `65.02.04`); `economic`: a chapter (`65.02`) | — |
| `titlu` | `economic` only, with `cod`: a titlu (`20`) | — |
| `sectiune` | `economic` only: `functionare`, `investitii` (by the titlu, D-009 section axis) | both |
| `sel` | accepted and ignored (the page's selected tile) | — |

A parameter that does not belong to the view (e.g. `titlu` in `functional`) is a 400.

```jsonc
{
  "an": 2025, "aniPublicati": [2022, 2024, 2025],
  "view": "functional", "domeniu": "educatie_cultura", "cod": "65.02", "titlu": null, "sectiune": null,
  "nivel": "subcapitol",                       // the level of copii[]
  "cale": [                                    // breadcrumb, root first
    { "nivel": null, "cod": null, "denumire": "Toate cheltuielile", "selectie": { "domeniu": null, "cod": null, "titlu": null } },
    { "nivel": "domeniu", "cod": null, "denumire": "Educație și Cultură", "selectie": { … } },
    { "nivel": "capitol", "cod": "65.02", "denumire": "INVATAMANT", "selectie": { … } }
  ],
  "total": { "aprobat": "583679000", "realizat": "452232300", "rataExecutie": 7748 },
  "totalAn": "2194027900",                     // the year's payments (functional block)
  "copii": [{
    "cheie": "65.02.04", "cod": "65.02.04", "denumire": "Invatamant secundar",
    "eticheta": "Subcapitol 65.02.04",
    "culoare": "educatie_cultura",             // domain key, or functionare / investitii
    "aprobat": "411027000", "realizat": "337308500", "rataExecutie": 8206,
    "pondere": 7459,                           // share of the level's payments
    "ponderePlati": 1537,                      // share of the year's payments
    "note": [],                                // D-009 notes of the chapters in this node
    "detalii": null,                           // where one level down leads (single-child levels skipped)
    "linieUnica": { "cod": "65.02.04.01", "denumire": "Invatamant secundar inferior" },
    "subnivel": null                           // { nivel, numar, primele[] } when detalii is set
  }],
  "note": []                                   // economic view: the Q-006 note on 70.02.05
}
```

Children are ordered by payments, largest first (Necategorisit last). Children with 0 or negative
payments are listed too (DS-002 shows them only in the table, D-021).

## C-005 · `GET /api/explorator/csv?…`

The detail lines under the same node as C-004 (same parameters and errors), as CSV (Q-004,
D-014, D-021): `content-type: text/csv; charset=utf-8`, `content-disposition: attachment;
filename="buget-sura-mare-<an>-<view>-<cod>.csv"` (`<cod>` is the code, `cod-titlu`, the
domain key or `toate`). UTF-8 with BOM, a first line `sep=;` (Excel then splits on `;` in any
language), `;` separator, CRLF. Amounts are whole lei and the rate a whole percent, rounded half away
from zero, so no cell has a decimal separator (D-021). Excel ignores the BOM after `sep=;`, so the
header is ASCII and the `Denumire` column is transliterated to ASCII (ș ş → s, ț ţ → t, ă â → a,
î → i; the API and the screens keep the diacritics). A code Excel would read as a number
(no dot or one dot, e.g. `55.02`, `20.30`) or as a date in Romanian settings (`20.01.30`) is written as
`="55.02"`, so Excel keeps it as text:

```text
sep=;
An;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie
2025;65.02.04.01;Invatamant secundar inferior;;4110270;3373085;82
2025;"=""55.02""";TRANZACTII PRIVIND DATORIA PUBLICA SI IMPRUMUTURI;;532000;529537;100
```

`Cod Capitol` is the functional code (functional view) or the chapter (economic view);
`Titlu Economic` is the economic code of a mixed-block line, empty in the functional view.
`Procent Execuție` is empty when the credite are not positive.

## C-006 · `GET /api/cautare?q=iluminat`

Line names that contain `q`, ignoring case and Romanian diacritics (D-021): functional expense
lines and revenue lines, at every level, in every published year (newest first). At most 50
results per year, largest `realizat` first, with the total count. `q`: 3 to 100 characters after
trimming, else 400 `parametru_invalid` (`q`).

```jsonc
{
  "q": "iluminat",
  "ani": [{
    "an": 2025, "total": 1,
    "rezultate": [{
      "tip": "cheltuieli",                     // or "venituri" (prevederi / încasări)
      "cod": "70.02.06", "denumire": "Iluminat public si electrificari",
      "aprobat": "34549000", "realizat": "34103400", "rataExecutie": 9871,
      "explorator": { "domeniu": "iluminat_dezvoltare", "cod": "70.02", "sel": "70.02.06" }  // null for revenues
    }]
  }]
}
```

## C-007 · `GET /api/cautare/csv?q=iluminat`

Every result of C-006 (same `q` and 400), with no 50 cap, as CSV (D-028): attachment
`buget-sura-mare-cautare-<q>.csv` (`<q>` in ASCII lower case, every other character `-`). The
C-005 format rules, the C-005 header plus `Tip` (`Cheltuieli` or `Venituri`); `Titlu Economic` is
empty; for a revenue line the amounts are prevederi definitive and încasări realizate. Newest year
first, in the page's order.

```text
sep=;
An;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie;Tip
2025;70.02.06;Iluminat public si electrificari;;345490;341034;99;Cheltuieli
```

## C-008 · `GET /api/comparatii/csv?axa=sectiune`

The comparison of C-003 for one axis (same `axa`, default `domeniu`), always in lei (D-028): a
`unitate` parameter is refused with 400 `parametru_invalid` (`unitate`), because a per-capita
amount is not whole lei. Attachment `buget-sura-mare-comparatii-<axa>.csv`, the C-005 format
rules. One row per category and published year (every category of the axis, also those with 0),
then one `Total` row per year. `Cod` is the category key, or the chapter for `axa=capitol`;
`Variatie Procent` is against the previous published year, empty for the first year and for a
value new against 0.

```text
sep=;
An;Axa;Cod;Categorie;Suma Aprobata;Suma Executata;Procent Executie;Variatie Procent
2022;sectiune;investitii;Investitii;…;…;…;
2024;sectiune;investitii;Investitii;…;…;…;…
2025;sectiune;;Total;48258490;…;…;…
```

## Examples

```bash
curl -s 'http://localhost:3000/api/sinteza?an=2024'
curl -s 'http://localhost:3000/api/semnale'
curl -s 'http://localhost:3000/api/comparatii?axa=capitol'
curl -s 'http://localhost:3000/api/explorator?view=economic&cod=65.02&sectiune=investitii'
curl -s -o explorator.csv 'http://localhost:3000/api/explorator/csv?domeniu=educatie_cultura&cod=65.02'
curl -s 'http://localhost:3000/api/cautare?q=iluminat'
```
