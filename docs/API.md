# Data API

Read-only REST endpoints (Next.js Route Handlers) over the **published** budget data. Each one
is a provided contract in `docs/agents/CONTRACTS.md` (C-001…C-003). The screens DS-001 (`/`) and
DS-004 (`/comparatii`) call the same functions (`src/db/budget-queries.ts`) directly.

This is a data interface, not a user-facing export: the export for users is CSV only (D-014).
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

## Examples

```bash
curl -s 'http://localhost:3000/api/sinteza?an=2024'
curl -s 'http://localhost:3000/api/semnale'
curl -s 'http://localhost:3000/api/comparatii?axa=capitol'
```
