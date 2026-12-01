// Read side of the data API (C-001..C-003) and of the screens DS-001 / DS-004. Every amount is
// aggregated in SQL on BIGINT bani from published batches only (D-007, D-011); rates and
// variations are integers in basis points (D-019). Lines are matched to the taxonomy at query
// time: the longest code prefix valid in the line's year wins, none → Necategorisit (D-009).
import { sql, type SQL } from 'drizzle-orm';
import { NECATEGORISIT, NECATEGORISIT_LABEL, type Axis } from '../lib/budget/taxonomy';
import type { ComparisonAxis, ComparisonUnit } from '../lib/budget/view-params';
import type { Db, Tx } from './client';

/** One key (category, chapter, subchapter) in one published year. */
export interface YearValue {
  an: number;
  aprobat: bigint;
  realizat: bigint;
  /** realizat / aprobat (D-011), basis points; null when aprobat is 0. */
  rataExecutie: number | null;
  /** Share of the year's total realizat, basis points. */
  pondere: number | null;
  /** Against the previous published year (LAG), basis points; null without a positive previous value. */
  variatie: number | null;
  /** The year compared with (2024 → 2022); null for the first published year. */
  fataDeAn: number | null;
  /** Taxonomy notes of the mappings that matched lines of this key in this year (D-009). */
  note: string[];
}
export interface KeyRow extends YearValue {
  cheie: string;
  denumire: string;
}

export interface Summary {
  an: number;
  aniPublicati: number[];
  kpi: {
    bugetAprobat: bigint;
    plati: bigint;
    platiPeSectiune: KeyRow[];
    incasari: bigint;
    incasariPeSursa: KeyRow[];
    /** Sold (încasări − plăți), D-011. */
    sold: bigint;
    rataExecutieCheltuieli: number | null;
    rataExecutieVenituri: number | null;
  };
  /** Only when locality_stats has the population of the year (D-008). Amount in bani. */
  perLocuitor: { populatie: number; sursa: string; plati: bigint } | null;
  domenii: KeyRow[];
  /** Investiții (axis 1) in every published year: the journalist's question (SCOPE §2.3). */
  investitii: KeyRow[];
}

export interface Signals {
  an: number;
  fataDeAn: number | null;
  variatii: {
    cod: string;
    denumire: string;
    nivel: 'atentie' | 'majora' | 'nou';
    platiAnterior: bigint;
    plati: bigint;
    diferenta: bigint;
    variatie: number | null;
  }[];
  executieScazuta: {
    cod: string;
    denumire: string;
    nivel: 'zero' | 'sub10';
    credite: bigint;
    plati: bigint;
    rataExecutie: number;
  }[];
}

export interface Comparison {
  axa: ComparisonAxis;
  unitate: ComparisonUnit;
  ani: number[];
  totaluri: YearValue[];
  randuri: { cheie: string; denumire: string; ani: YearValue[] }[];
}

/** Years with both an expense and a revenue batch published. */
export const YEARS = sql`
  pub AS (SELECT id, kind, fiscal_year FROM import_batches WHERE status = 'published'),
  years AS (SELECT fiscal_year AS y FROM pub GROUP BY fiscal_year HAVING count(DISTINCT kind) = 2)`;

/** D-009 matching of `code` in `year` on one axis, as a LATERAL join named `cat` (or `alias`); `code_prefix` is the matched row's. */
export const matchCategory = (axis: Axis, code: SQL, year: SQL, alias = 'cat') => sql`
  LEFT JOIN LATERAL (
    SELECT c.key, c.label, m.note, m.code_prefix
    FROM budget_taxonomy_mapping m JOIN budget_categories c ON c.id = m.category_id
    WHERE m.axis = ${axis}
      AND (${code} = m.code_prefix OR ${code} LIKE m.code_prefix || '.%')
      AND (m.valid_from_year IS NULL OR m.valid_from_year <= ${year})
      AND (m.valid_to_year IS NULL OR ${year} <= m.valid_to_year)
    ORDER BY length(m.code_prefix) DESC
    LIMIT 1
  ) ${sql.raw(alias)} ON true`;

const byCategory = sql`coalesce(cat.key, ${NECATEGORISIT}) AS cheie, coalesce(cat.label, ${NECATEGORISIT_LABEL}) AS denumire, cat.note`;

/** Detail lines of one block of the published expense batches (summary rows excluded, DATA.md §4.2). */
const expenseLeaves = (block: 'functional' | 'economic_summary', join: SQL = sql``) => sql`
  expense_lines l
  JOIN pub b ON b.id = l.import_id AND b.kind = 'expense'
  JOIN years ON years.y = b.fiscal_year
  ${join}
  WHERE l.block = ${block} AND l.is_leaf AND NOT l.is_summary`;

const expenseAmounts = sql`l.credite_bugetare_definitive AS aprobat, l.plati_efectuate AS realizat`;

/** Rows (y, cheie, denumire, aprobat, realizat, note): one per line. */
const FACTS: Record<'domeniu' | 'sectiune' | 'sursa' | 'capitol' | 'subcapitol' | 'cheltuieli' | 'venituri', SQL> = {
  domeniu: sql`SELECT b.fiscal_year AS y, ${byCategory}, ${expenseAmounts}
    FROM ${expenseLeaves('functional', matchCategory('domain', sql`l.functional_code`, sql`b.fiscal_year`))}`,
  // Axis 1 by the economic titlu, on the economic summary block (Titluri 10–85).
  sectiune: sql`SELECT b.fiscal_year AS y, ${byCategory}, ${expenseAmounts}
    FROM ${expenseLeaves('economic_summary', matchCategory('section', sql`l.titlu`, sql`b.fiscal_year`))}
      AND l.titlu IS NOT NULL`,
  sursa: sql`SELECT b.fiscal_year AS y, ${byCategory},
      l.prevederi_definitive AS aprobat, l.incasari_realizate AS realizat
    FROM revenue_lines l
    JOIN pub b ON b.id = l.import_id AND b.kind = 'revenue'
    JOIN years ON years.y = b.fiscal_year
    ${matchCategory('revenue_source', sql`l.functional_code`, sql`b.fiscal_year`)}
    WHERE l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL`,
  capitol: groupedByCode(sql`split_part(l.functional_code, '.', 1) || '.' || split_part(l.functional_code, '.', 2)`),
  // D-010: capitol.subcapitol; a chapter without subchapters is its own subchapter.
  subcapitol: groupedByCode(sql`array_to_string((string_to_array(l.functional_code, '.'))[1:3], '.')`),
  cheltuieli: sql`SELECT b.fiscal_year AS y, 'total' AS cheie, 'Total' AS denumire, NULL::text AS note, ${expenseAmounts}
    FROM ${expenseLeaves('functional')}`,
  venituri: sql`SELECT b.fiscal_year AS y, 'total' AS cheie, 'Total' AS denumire, NULL::text AS note,
      l.prevederi_definitive AS aprobat, l.incasari_realizate AS realizat
    FROM revenue_lines l
    JOIN pub b ON b.id = l.import_id AND b.kind = 'revenue'
    JOIN years ON years.y = b.fiscal_year
    WHERE l.is_leaf AND NOT l.is_summary`,
};
/** Functional leaves grouped by a code; the name is the one of that code's own row in the batch. */
function groupedByCode(code: SQL): SQL {
  return sql`SELECT b.fiscal_year AS y, ${code} AS cheie,
      coalesce((SELECT h.name FROM expense_lines h
        WHERE h.import_id = l.import_id AND h.block = 'functional' AND h.functional_code = ${code}
        ORDER BY h.source_row LIMIT 1), ${code}) AS denumire,
      NULL::text AS note, ${expenseAmounts}
    FROM ${expenseLeaves('functional')}`;
}

type Row = {
  y: number;
  cheie: string;
  denumire: string;
  aprobat: string;
  realizat: string;
  prev_y: number | null;
  prev_r: string | null;
  /** Basis points as BIGINT (pg returns strings): a ratio can exceed the int range (review of PR #8). */
  rata: string | null;
  pondere: string | null;
  variatie: string | null;
  note: string[];
};

/**
 * Every key in every published year (missing = 0, D-019), with LAG over the published years.
 * `perCapita` divides the shown amounts by the year's population; rates, shares and variations
 * are computed on the unrounded values, so they match the lei view (review of PR #8).
 */
function comparisonSql(facts: SQL, perCapita = false): SQL {
  const population = perCapita ? sql`s.population::numeric` : sql`1::numeric`;
  return sql`WITH ${YEARS},
    facts AS (${facts}),
    agg AS (
      SELECT y, cheie, sum(aprobat) AS a, sum(realizat) AS r,
        coalesce(array_agg(DISTINCT note ORDER BY note) FILTER (WHERE note IS NOT NULL), '{}') AS note
      FROM facts GROUP BY y, cheie),
    keys AS (SELECT cheie, (array_agg(denumire ORDER BY y DESC))[1] AS denumire FROM facts GROUP BY cheie),
    grid AS (
      SELECT years.y, keys.cheie, keys.denumire,
        coalesce(agg.a, 0) AS a, coalesce(agg.r, 0) AS r, ${population} AS pop,
        coalesce(agg.note, '{}') AS note
      FROM years CROSS JOIN keys
      LEFT JOIN agg ON agg.y = years.y AND agg.cheie = keys.cheie
      LEFT JOIN locality_stats s ON s.year = years.y),
    lagged AS (
      SELECT *, LAG(r) OVER w AS prev_r, LAG(pop) OVER w AS prev_pop, LAG(y) OVER w AS prev_y,
        sum(r) OVER (PARTITION BY y) AS total_r
      FROM grid WINDOW w AS (PARTITION BY cheie ORDER BY y))
    SELECT y, cheie, denumire,
      round(a / pop)::bigint::text AS aprobat, round(r / pop)::bigint::text AS realizat,
      prev_y, round(prev_r / prev_pop)::bigint::text AS prev_r, note,
      CASE WHEN a > 0 THEN round(r * 10000::numeric / a)::bigint END AS rata,
      CASE WHEN total_r > 0 THEN round(r * 10000::numeric / total_r)::bigint END AS pondere,
      -- (r/pop − prev_r/prev_pop) / (prev_r/prev_pop), exact; pop = 1 in lei
      CASE WHEN prev_r > 0 THEN round((r * prev_pop - prev_r * pop) * 10000::numeric / (prev_r * pop))::bigint END AS variatie
    FROM lagged`;
}

async function rows(db: Db | Tx, query: SQL): Promise<Row[]> {
  return (await db.execute<Row>(query)).rows;
}

/** Basis points fit a JS number exactly (below 2^53). */
const bp = (x: string | null) => (x === null ? null : Number(x));

const toYearValue = (r: Row): YearValue => ({
  an: r.y,
  aprobat: BigInt(r.aprobat),
  realizat: BigInt(r.realizat),
  rataExecutie: bp(r.rata),
  pondere: bp(r.pondere),
  variatie: bp(r.variatie),
  fataDeAn: r.prev_y,
  note: r.note,
});
const toKeyRow = (r: Row): KeyRow => ({ cheie: r.cheie, denumire: r.denumire, ...toYearValue(r) });

/** Largest realizat first; Necategorisit last. */
const byRealizat = (a: KeyRow, b: KeyRow) =>
  Number(a.cheie === NECATEGORISIT) - Number(b.cheie === NECATEGORISIT) ||
  (b.realizat > a.realizat ? 1 : b.realizat < a.realizat ? -1 : 0);

export async function listPublishedYears(db: Db | Tx): Promise<number[]> {
  const result = await db.execute<{ y: number }>(sql`WITH ${YEARS} SELECT y FROM years ORDER BY y`);
  return result.rows.map((r) => r.y);
}

/** The requested year if published; with null, the latest published year (D-019). */
export async function resolveYear(db: Db | Tx, year: number | null): Promise<{ year: number; years: number[] } | null> {
  const years = await listPublishedYears(db);
  const chosen = year ?? years.at(-1);
  return chosen !== undefined && years.includes(chosen) ? { year: chosen, years } : null;
}

const inYear = (query: SQL, year: number) => sql`SELECT * FROM (${query}) q WHERE y = ${year} ORDER BY cheie`;

/** C-001. Null when the year is not published (or nothing is). */
export async function getSummary(db: Db | Tx, year: number | null): Promise<Summary | null> {
  const resolved = await resolveYear(db, year);
  if (!resolved) return null;
  const an = resolved.year;
  const [expense, revenue, sections, sources, domains, invest, population] = await Promise.all([
    rows(db, inYear(comparisonSql(FACTS.cheltuieli), an)),
    rows(db, inYear(comparisonSql(FACTS.venituri), an)),
    rows(db, inYear(comparisonSql(FACTS.sectiune), an)),
    rows(db, inYear(comparisonSql(FACTS.sursa), an)),
    rows(db, inYear(comparisonSql(FACTS.domeniu), an)),
    rows(db, sql`SELECT * FROM (${comparisonSql(FACTS.sectiune)}) q WHERE cheie = 'investitii' ORDER BY y`),
    db.execute<{ population: number; population_source: string; plati: string }>(sql`
      WITH ${YEARS}, facts AS (${FACTS.cheltuieli})
      SELECT s.population, s.population_source,
        round((SELECT coalesce(sum(realizat), 0) FROM facts WHERE y = ${an})::numeric / s.population)::bigint::text AS plati
      FROM locality_stats s WHERE s.year = ${an} AND s.population IS NOT NULL`),
  ]);
  const e = expense[0];
  const r = revenue[0];
  const plati = e ? BigInt(e.realizat) : 0n;
  const incasari = r ? BigInt(r.realizat) : 0n;
  const p = population.rows[0];
  return {
    an,
    aniPublicati: resolved.years,
    kpi: {
      bugetAprobat: e ? BigInt(e.aprobat) : 0n,
      plati,
      platiPeSectiune: sections.map(toKeyRow).sort(byRealizat),
      incasari,
      incasariPeSursa: sources.map(toKeyRow).sort(byRealizat),
      sold: incasari - plati,
      rataExecutieCheltuieli: bp(e?.rata ?? null),
      rataExecutieVenituri: bp(r?.rata ?? null),
    },
    perLocuitor: p ? { populatie: p.population, sursa: p.population_source, plati: BigInt(p.plati) } : null,
    domenii: domains.map(toKeyRow).sort(byRealizat),
    investitii: invest.map(toKeyRow),
  };
}

/** C-002: D-010 signals per subchapter on payments, with the D-019 comparison base. */
export async function getSignals(db: Db | Tx, year: number | null): Promise<Signals | null> {
  const resolved = await resolveYear(db, year);
  if (!resolved) return null;
  const an = resolved.year;
  const subchapters = await db.execute<Row & { nivel_v: string | null; nivel_e: string | null }>(sql`
    SELECT q.*,
      CASE
        WHEN q.prev_y IS NULL THEN NULL
        WHEN q.prev_r::bigint > 0 AND (q.realizat::bigint - q.prev_r::bigint) * 2 > q.prev_r::bigint THEN 'majora'
        WHEN q.prev_r::bigint > 0 AND (q.realizat::bigint - q.prev_r::bigint) * 10 > q.prev_r::bigint * 3 THEN 'atentie'
        WHEN q.prev_r::bigint = 0 AND q.realizat::bigint > 0 THEN 'nou'
      END AS nivel_v,
      CASE
        WHEN q.aprobat::bigint <= 0 THEN NULL
        WHEN q.realizat::bigint = 0 THEN 'zero'
        WHEN q.realizat::bigint * 10 < q.aprobat::bigint THEN 'sub10'
      END AS nivel_e
    FROM (${comparisonSql(FACTS.subcapitol)}) q
    WHERE q.y = ${an}
    ORDER BY q.cheie`);
  const order = { majora: 0, atentie: 1, nou: 2 } as const;
  const list = subchapters.rows;
  return {
    an,
    fataDeAn: list[0]?.prev_y ?? resolved.years[resolved.years.indexOf(an) - 1] ?? null,
    variatii: list
      .filter((r) => r.nivel_v !== null)
      .map((r) => {
        const prev = BigInt(r.prev_r ?? '0');
        const cur = BigInt(r.realizat);
        return {
          cod: r.cheie,
          denumire: r.denumire,
          nivel: r.nivel_v as keyof typeof order,
          platiAnterior: prev,
          plati: cur,
          diferenta: cur - prev,
          variatie: r.nivel_v === 'nou' ? null : bp(r.variatie),
        };
      })
      .sort((a, b) => order[a.nivel] - order[b.nivel] || (b.diferenta > a.diferenta ? 1 : b.diferenta < a.diferenta ? -1 : 0)),
    executieScazuta: list
      .filter((r) => r.nivel_e !== null)
      .map((r) => ({
        cod: r.cheie,
        denumire: r.denumire,
        nivel: r.nivel_e as 'zero' | 'sub10',
        credite: BigInt(r.aprobat),
        plati: BigInt(r.realizat),
        rataExecutie: bp(r.rata) ?? 0,
      }))
      .sort((a, b) => (b.credite > a.credite ? 1 : b.credite < a.credite ? -1 : 0)),
  };
}

/**
 * Per capita is possible when every published year has a population in locality_stats (D-008).
 * With no published year there is nothing to divide: true, and the comparison is empty.
 */
export async function perCapitaAvailable(db: Db | Tx): Promise<boolean> {
  const result = await db.execute<{ ok: boolean }>(sql`
    WITH ${YEARS}
    SELECT count(s.population) = count(*) AS ok
    FROM years LEFT JOIN locality_stats s ON s.year = years.y`);
  return result.rows[0]!.ok;
}

/** The population used for per capita, per published year (D-008, D-020). */
export async function listPopulation(db: Db | Tx): Promise<{ an: number; populatie: number; sursa: string }[]> {
  const result = await db.execute<{ an: number; populatie: number; sursa: string }>(sql`
    WITH ${YEARS}
    SELECT years.y AS an, s.population AS populatie, s.population_source AS sursa
    FROM years JOIN locality_stats s ON s.year = years.y
    WHERE s.population IS NOT NULL
    ORDER BY years.y`);
  return result.rows;
}

/** C-003. 'populatie_lipsa' when per capita is asked and a published year has no population. */
export async function getComparison(
  db: Db | Tx,
  axa: ComparisonAxis,
  unitate: ComparisonUnit,
): Promise<Comparison | 'populatie_lipsa'> {
  const perCapita = unitate === 'per-locuitor';
  if (perCapita && !(await perCapitaAvailable(db))) return 'populatie_lipsa';
  const ordered = (q: SQL) => sql`SELECT * FROM (${q}) q ORDER BY cheie, y`;
  const [years, totals, detail] = await Promise.all([
    listPublishedYears(db),
    rows(db, ordered(comparisonSql(axa === 'sursa' ? FACTS.venituri : FACTS.cheltuieli, perCapita))),
    rows(db, ordered(comparisonSql(FACTS[axa], perCapita))),
  ]);
  const grouped = new Map<string, { cheie: string; denumire: string; ani: YearValue[] }>();
  for (const r of detail) {
    const g = grouped.get(r.cheie) ?? { cheie: r.cheie, denumire: r.denumire, ani: [] };
    g.ani.push(toYearValue(r));
    grouped.set(r.cheie, g);
  }
  const latest = (g: { ani: YearValue[] }) => g.ani.at(-1)?.realizat ?? 0n;
  const randuri = [...grouped.values()].sort((a, b) =>
    axa === 'capitol'
      ? a.cheie.localeCompare(b.cheie)
      : Number(a.cheie === NECATEGORISIT) - Number(b.cheie === NECATEGORISIT) ||
        (latest(b) > latest(a) ? 1 : latest(b) < latest(a) ? -1 : 0),
  );
  return { axa, unitate, ani: years, totaluri: totals.map(toYearValue), randuri };
}
