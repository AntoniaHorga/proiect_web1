// Read side of DS-002 (/explorator) and DS-003 (/cautare), and of C-004..C-006. Amounts are
// summed in SQL on BIGINT bani from the published batch of the year (D-007, D-011); rates are
// basis points (D-019). The explorer's levels come from one ROLLUP per view (Q-006).
import { sql, type SQL } from 'drizzle-orm';
import type { CsvLine } from '../lib/budget/csv';
import { buildExplorer, type ExplorerLevel, type ExplorerPath, type ExplorerRow } from '../lib/budget/explorer';
import { NECATEGORISIT, NECATEGORISIT_LABEL } from '../lib/budget/taxonomy';
import type { ExplorerParams } from '../lib/budget/view-params';
import { matchCategory, resolveYear, YEARS } from './budget-queries';
import type { Db, Tx } from './client';

/** The explorer's view without the selected child (which only the page uses). */
export type ExplorerSelection = Omit<ExplorerParams, 'sel'>;

export interface Explorer extends ExplorerLevel {
  an: number;
  aniPublicati: number[];
  view: ExplorerSelection['view'];
  domeniu: string | null;
  cod: string | null;
  titlu: string | null;
  sectiune: ExplorerSelection['sectiune'];
  /** Payments of the whole year (functional block), for the share in the panel. */
  totalAn: bigint;
  /** Notes on the whole view (Q-006 for the economic view). */
  note: string[];
}
export type ExplorerError = 'an_nepublicat' | 'nivel_inexistent';

/** Q-006: shown with the economic view. */
export const ECONOMIC_VIEW_NOTE =
  'În vederea economică, alimentarea cu apă (70.02.05) nu poate fi separată de restul capitolului 70.02: fișierul dă titlurile economice doar pe capitol.';

const rate = (a: SQL, r: SQL) => sql`CASE WHEN ${a} > 0 THEN round(${r} * 10000::numeric / ${a})::bigint::text END`;
/** The first `n` segments of a dotted code, or NULL when it has fewer. */
const prefix = (code: SQL, n: number) =>
  sql`CASE WHEN cardinality(string_to_array(${code}, '.')) >= ${n} THEN array_to_string((string_to_array(${code}, '.'))[1:${sql.raw(String(n))}], '.') END`;

/** The published expense batch of the year. */
const batchOf = (an: number) => sql`batch AS (SELECT id FROM import_batches WHERE status = 'published' AND kind = 'expense' AND fiscal_year = ${an})`;
const nameOf = (block: 'functional' | 'mixed', where: SQL) =>
  sql`(SELECT h.name FROM expense_lines h WHERE h.import_id = (SELECT id FROM batch) AND h.block = ${block} AND ${where} ORDER BY h.source_row LIMIT 1)`;

type RollupRow = { k1: string | null; k2: string | null; k3: string | null; k4: string | null; depth: number; denumire: string | null; culoare: string | null; a: string; r: string; rata: string | null };

/** Domeniu → Capitol → Subcapitol → Paragraf on the functional detail lines (D-009 domains). */
function functionalRollup(an: number): SQL {
  return sql`WITH ${batchOf(an)},
    lines AS (
      SELECT coalesce(cat.key, ${NECATEGORISIT}) AS dom, coalesce(cat.label, ${NECATEGORISIT_LABEL}) AS dom_label,
        ${prefix(sql`l.functional_code`, 2)} AS cap, ${prefix(sql`l.functional_code`, 3)} AS sub, ${prefix(sql`l.functional_code`, 4)} AS par,
        l.credite_bugetare_definitive AS a, l.plati_efectuate AS r
      FROM expense_lines l JOIN batch ON batch.id = l.import_id
      ${matchCategory('domain', sql`l.functional_code`, sql`${an}::smallint`)}
      WHERE l.block = 'functional' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL),
    agg AS (
      SELECT dom AS k1, cap AS k2, sub AS k3, par AS k4, 4 - (grouping(dom) + grouping(cap) + grouping(sub) + grouping(par)) AS depth,
        max(dom_label) AS dom_label, sum(a) AS a, sum(r) AS r
      FROM lines GROUP BY ROLLUP (dom, cap, sub, par))
    SELECT k1, k2, k3, k4, depth, k1 AS culoare, a::text AS a, r::text AS r, ${rate(sql`a`, sql`r`)} AS rata,
      CASE depth WHEN 1 THEN dom_label
        WHEN 0 THEN NULL
        ELSE ${nameOf('functional', sql`h.functional_code = (ARRAY[k2, k3, k4])[depth - 1]`)} END AS denumire
    FROM agg`;
}

/** Capitol → Titlu → Articol on the mixed block (chapter × economic code), with the section filter. */
function economicRollup(an: number, sectiune: string | null): SQL {
  return sql`WITH ${batchOf(an)},
    lines AS (
      SELECT l.functional_code AS cap, l.titlu AS tit, CASE WHEN l.articol IS NOT NULL THEN l.titlu || '.' || l.articol END AS art,
        coalesce(cat.key, ${NECATEGORISIT}) AS sect, coalesce(dom.key, ${NECATEGORISIT}) AS dom,
        l.credite_bugetare_definitive AS a, l.plati_efectuate AS r
      FROM expense_lines l JOIN batch ON batch.id = l.import_id
      ${matchCategory('section', sql`l.titlu`, sql`${an}::smallint`)}
      ${matchCategory('domain', sql`l.functional_code`, sql`${an}::smallint`, 'dom')}
      WHERE l.block = 'mixed' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL AND l.titlu IS NOT NULL
        AND (${sectiune}::text IS NULL OR cat.key = ${sectiune})),
    agg AS (
      SELECT cap AS k1, tit AS k2, art AS k3, NULL::text AS k4, 3 - (grouping(cap) + grouping(tit) + grouping(art)) AS depth,
        max(dom) AS dom, max(sect) AS sect, sum(a) AS a, sum(r) AS r
      FROM lines GROUP BY ROLLUP (cap, tit, art))
    SELECT k1, k2, k3, k4, depth, CASE WHEN depth = 1 THEN dom ELSE sect END AS culoare,
      a::text AS a, r::text AS r, ${rate(sql`a`, sql`r`)} AS rata,
      CASE depth
        WHEN 0 THEN NULL
        WHEN 1 THEN ${nameOf('mixed', sql`h.functional_code = k1 AND h.economic_code IS NULL`)}
        ELSE ${nameOf('mixed', sql`h.functional_code = k1 AND h.economic_code = (ARRAY[k2, k3])[depth - 1]`)} END AS denumire
    FROM agg`;
}

const bp = (x: string | null) => (x === null ? null : Number(x));

function toRows(rows: RollupRow[]): ExplorerRow[] {
  const out: ExplorerRow[] = [];
  for (const r of rows) {
    const keys = [r.k1, r.k2, r.k3, r.k4].slice(0, r.depth);
    // A line with fewer code levels (a subchapter without paragraphs) repeats its parent: skip it.
    if (keys.some((k) => k === null)) continue;
    const own = keys as string[];
    out.push({
      keys: own,
      denumire: r.denumire ?? own.at(-1) ?? '',
      culoare: r.culoare ?? '',
      aprobat: BigInt(r.a),
      realizat: BigInt(r.r),
      rataExecutie: bp(r.rata),
    });
  }
  return out;
}

/** D-009 notes on the domain axis valid in the year, by the chapter of their code prefix. */
async function notesByChapter(db: Db | Tx, an: number): Promise<Map<string, string[]>> {
  const result = await db.execute<{ cap: string; note: string }>(sql`
    SELECT DISTINCT array_to_string((string_to_array(m.code_prefix, '.'))[1:2], '.') AS cap, m.note
    FROM budget_taxonomy_mapping m
    WHERE m.axis = 'domain' AND m.note IS NOT NULL
      AND (m.valid_from_year IS NULL OR m.valid_from_year <= ${an})
      AND (m.valid_to_year IS NULL OR ${an} <= m.valid_to_year)
    ORDER BY 1, 2`);
  const map = new Map<string, string[]>();
  for (const r of result.rows) map.set(r.cap, [...(map.get(r.cap) ?? []), r.note]);
  return map;
}

async function yearPayments(db: Db | Tx, an: number): Promise<bigint> {
  const result = await db.execute<{ r: string }>(sql`WITH ${batchOf(an)}
    SELECT coalesce(sum(l.plati_efectuate), 0)::text AS r
    FROM expense_lines l JOIN batch ON batch.id = l.import_id
    WHERE l.block = 'functional' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL`);
  return BigInt(result.rows[0]!.r);
}

/** C-004. The children of the selected node, with the breadcrumb and the totals. */
export async function getExplorer(db: Db | Tx, s: ExplorerSelection): Promise<Explorer | ExplorerError> {
  const resolved = await resolveYear(db, s.an);
  if (!resolved) return 'an_nepublicat';
  const an = resolved.year;
  const functional = s.view === 'functional';
  const [rollup, totalAn, notes] = await Promise.all([
    db.execute<RollupRow>(functional ? functionalRollup(an) : economicRollup(an, s.sectiune)),
    yearPayments(db, an),
    functional ? notesByChapter(db, an) : Promise.resolve(new Map<string, string[]>()),
  ]);
  const path: ExplorerPath = { domeniu: s.domeniu, cod: s.cod, titlu: s.titlu };
  const level = buildExplorer(s.view, toRows(rollup.rows), path, { yearTotal: totalAn, notesByChapter: notes });
  if (!level) return 'nivel_inexistent';
  return {
    an,
    aniPublicati: resolved.years,
    view: s.view,
    domeniu: s.domeniu,
    cod: s.cod,
    titlu: s.titlu,
    sectiune: s.sectiune,
    ...level,
    totalAn,
    note: functional ? [] : [ECONOMIC_VIEW_NOTE],
  };
}

/** C-005 (Q-004, D-021): the detail lines under the selected node, in file order. */
export async function getExplorerLines(db: Db | Tx, s: ExplorerSelection): Promise<{ an: number; linii: CsvLine[] } | ExplorerError> {
  const explorer = await getExplorer(db, s);
  if (typeof explorer === 'string') return explorer;
  const an = explorer.an;
  const under = (code: SQL, value: string | null) => (value === null ? sql`true` : sql`(${code} = ${value} OR ${code} LIKE ${`${value}.%`})`);
  const query =
    s.view === 'functional'
      ? sql`WITH ${batchOf(an)}
        SELECT l.functional_code AS cod, NULL::text AS titlu, l.name AS denumire,
          l.credite_bugetare_definitive::text AS a, l.plati_efectuate::text AS r,
          ${rate(sql`l.credite_bugetare_definitive`, sql`l.plati_efectuate`)} AS rata
        FROM expense_lines l JOIN batch ON batch.id = l.import_id
        ${matchCategory('domain', sql`l.functional_code`, sql`${an}::smallint`)}
        WHERE l.block = 'functional' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL
          AND (${s.domeniu}::text IS NULL OR coalesce(cat.key, ${NECATEGORISIT}) = ${s.domeniu})
          AND ${under(sql`l.functional_code`, s.cod)}
        ORDER BY l.source_row`
      : sql`WITH ${batchOf(an)}
        SELECT l.functional_code AS cod, l.economic_code AS titlu, l.name AS denumire,
          l.credite_bugetare_definitive::text AS a, l.plati_efectuate::text AS r,
          ${rate(sql`l.credite_bugetare_definitive`, sql`l.plati_efectuate`)} AS rata
        FROM expense_lines l JOIN batch ON batch.id = l.import_id
        ${matchCategory('section', sql`l.titlu`, sql`${an}::smallint`)}
        WHERE l.block = 'mixed' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL AND l.titlu IS NOT NULL
          AND (${s.cod}::text IS NULL OR l.functional_code = ${s.cod})
          AND (${s.titlu}::text IS NULL OR l.titlu = ${s.titlu})
          AND (${s.sectiune}::text IS NULL OR cat.key = ${s.sectiune})
        ORDER BY l.source_row`;
  const result = await db.execute<{ cod: string; titlu: string | null; denumire: string; a: string; r: string; rata: string | null }>(query);
  return {
    an,
    linii: result.rows.map((r) => ({
      an,
      cod: r.cod,
      denumire: r.denumire,
      titluEconomic: r.titlu,
      aprobat: BigInt(r.a),
      realizat: BigInt(r.r),
      rataExecutie: bp(r.rata),
    })),
  };
}

export interface SearchResult {
  tip: 'cheltuieli' | 'venituri';
  cod: string;
  denumire: string;
  /** Credite / prevederi definitive and plăți / încasări, in bani. */
  aprobat: bigint;
  realizat: bigint;
  rataExecutie: number | null;
  /** Expenses: the explorer level that lists this line, with the line selected (PATTERN-004). */
  explorator: { domeniu: string; cod: string | null; sel: string } | null;
}
export interface Search {
  q: string;
  ani: { an: number; total: number; rezultate: SearchResult[] }[];
}

/** D-021: at most this many results per year. */
export const SEARCH_LIMIT = 50;
/** Romanian diacritics (comma and cedilla forms) folded to plain letters, on both sides of the match. */
const FOLD_FROM = 'ĂÂÎȘȚŞŢăâîșțşţ';
const FOLD_TO = 'AAISTSTaaistst';
const folded = (text: SQL) => sql`lower(translate(${text}, ${FOLD_FROM}, ${FOLD_TO}))`;

/**
 * C-006 (D-021): line names of the functional expense block and of the revenue files that contain
 * `q`, ignoring case and diacritics and the "- " of a word split across lines (Q-007), per published year. `q` is a bound parameter; its % and _
 * are escaped, so they match themselves.
 */
/**
 * The explorer level that lists a functional line, with the line selected. The explorer's nodes stop
 * at the subchapter (a paragraph is a leaf), so a deeper code selects the paragraph that holds it
 * (review of PR #11, finding 4).
 */
function explorerLink(domeniu: string, parts: string[]): NonNullable<SearchResult['explorator']> {
  const depth = Math.min(parts.length, 4);
  return { domeniu, cod: depth === 2 ? null : parts.slice(0, depth - 1).join('.'), sel: parts.slice(0, depth).join('.') };
}

/** `limit`: results per year (the page shows SEARCH_LIMIT); null for every match (the CSV, D-028). */
export async function searchLines(db: Db | Tx, q: string, { limit = SEARCH_LIMIT }: { limit?: number | null } = {}): Promise<Search> {
  const escaped = q.normalize('NFC').replace(/[\\%_]/g, (c) => `\\${c}`);
  const pattern = sql`'%' || ${folded(sql`${escaped}::text`)} || '%'`;
  // Also without "- ": a word split across lines in the file („dezvol- tare”) is found whole (Q-007).
  const match = (name: SQL) =>
    sql`(${folded(name)} LIKE ${pattern} ESCAPE '\\' OR replace(${folded(name)}, '- ', '') LIKE ${pattern} ESCAPE '\\')`;
  const [years, result] = await Promise.all([
    db.execute<{ y: number }>(sql`WITH ${YEARS} SELECT y FROM years ORDER BY y DESC`),
    db.execute<{ y: number; tip: SearchResult['tip']; cod: string; denumire: string; a: string; r: string; rata: string | null; dom: string | null; total: string }>(sql`
      WITH ${YEARS},
      hits AS (
        SELECT b.fiscal_year AS y, 'cheltuieli' AS tip, l.functional_code AS cod, l.name AS denumire,
          l.credite_bugetare_definitive AS a, l.plati_efectuate AS r, coalesce(cat.key, ${NECATEGORISIT}) AS dom
        FROM expense_lines l
        JOIN pub b ON b.id = l.import_id AND b.kind = 'expense'
        JOIN years ON years.y = b.fiscal_year
        ${matchCategory('domain', sql`l.functional_code`, sql`b.fiscal_year`)}
        WHERE l.block = 'functional' AND NOT l.is_summary AND l.functional_code IS NOT NULL AND ${match(sql`l.name`)}
        UNION ALL
        SELECT b.fiscal_year, 'venituri', l.functional_code, l.name, l.prevederi_definitive, l.incasari_realizate, NULL
        FROM revenue_lines l
        JOIN pub b ON b.id = l.import_id AND b.kind = 'revenue'
        JOIN years ON years.y = b.fiscal_year
        WHERE NOT l.is_summary AND l.functional_code IS NOT NULL AND ${match(sql`l.name`)}),
      ranked AS (
        SELECT *, count(*) OVER (PARTITION BY y) AS total,
          row_number() OVER (PARTITION BY y ORDER BY r DESC, cod, tip) AS rn
        FROM hits)
      SELECT y, tip, cod, denumire, a::text AS a, r::text AS r, ${rate(sql`a`, sql`r`)} AS rata, dom, total::text AS total
      FROM ranked WHERE ${limit === null ? sql`true` : sql`rn <= ${limit}`}
      ORDER BY y DESC, rn`),
  ]);
  const byYear = new Map(years.rows.map((r) => [r.y, { an: r.y, total: 0, rezultate: [] as SearchResult[] }]));
  for (const r of result.rows) {
    const year = byYear.get(r.y)!;
    year.total = Number(r.total);
    const parts = r.cod.split('.');
    year.rezultate.push({
      tip: r.tip,
      cod: r.cod,
      denumire: r.denumire,
      aprobat: BigInt(r.a),
      realizat: BigInt(r.r),
      rataExecutie: bp(r.rata),
      explorator: r.tip === 'cheltuieli' && parts.length >= 2 ? explorerLink(r.dom!, parts) : null,
    });
  }
  return { q, ani: [...byYear.values()] };
}
