// Data API queries (C-001..C-003, D-009, D-010, D-011, D-019) on a real PostgreSQL 16.
// Every test rolls back. Synthetic data uses the years 2990-2993, apart from any real import.
import { readFileSync } from 'node:fs';
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getComparison, getSignals, getSummary, listPublishedYears } from '../../src/db/budget-queries';
import { comparisonCsv } from '../../src/lib/budget/csv';
import type { Tx } from '../../src/db/client';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { expenseLines, importBatches, localityStats, revenueLines } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

const LEI = 100n;
let seq = 0;

async function addBatch(tx: Tx, kind: 'expense' | 'revenue', year: number, status: 'published' | 'reconciled' = 'published') {
  seq += 1;
  const [row] = await tx
    .insert(importBatches)
    .values({
      kind,
      fiscalYear: year,
      sourceFilename: 'test.xlsx',
      sourceSha256: `q${String(seq).padStart(63, '0')}`,
      columnLayout: kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
      status,
      reconciliationStatus: 'exact_match',
      reconciledAt: new Date(),
      publishedAt: status === 'published' ? new Date() : null,
    })
    .returning({ id: importBatches.id });
  return row!.id;
}

interface ExpenseInput {
  code?: string;
  titlu?: string;
  block?: 'functional' | 'economic_summary';
  name?: string;
  credite?: bigint;
  plati?: bigint;
  leaf?: boolean;
}
let row = 0;
async function addExpense(tx: Tx, importId: number, e: ExpenseInput) {
  row += 1;
  const block = e.block ?? (e.titlu ? 'economic_summary' : 'functional');
  await tx.insert(expenseLines).values({
    importId,
    sourceRow: row,
    block,
    functionalCode: block === 'functional' ? e.code! : '50.02',
    titlu: e.titlu ?? null,
    economicCode: e.titlu ?? null,
    name: e.name ?? `linie ${e.code ?? e.titlu}`,
    isSummary: false,
    isLeaf: e.leaf ?? true,
    crediteBugetareDefinitive: (e.credite ?? 0n) * LEI,
    platiEfectuate: (e.plati ?? 0n) * LEI,
  });
}
async function addRevenue(tx: Tx, importId: number, code: string, prevederi: bigint, incasari: bigint) {
  row += 1;
  await tx.insert(revenueLines).values({
    importId,
    sourceRow: row,
    functionalCode: code,
    name: `venit ${code}`,
    isSummary: false,
    isLeaf: true,
    prevederiDefinitive: prevederi * LEI,
    incasariRealizate: incasari * LEI,
  });
}

/** A year with one expense and one revenue batch, both published. */
async function addYear(tx: Tx, year: number) {
  return { expense: await addBatch(tx, 'expense', year), revenue: await addBatch(tx, 'revenue', year) };
}

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

describe('listPublishedYears', () => {
  it('lists only years with both kinds published, ascending', async () => {
    await inRollback(async (tx) => {
      await addYear(tx, 2990);
      await addBatch(tx, 'expense', 2991); // no revenue batch published
      await addBatch(tx, 'revenue', 2991, 'reconciled');
      await addYear(tx, 2993);
      const years = await listPublishedYears(tx);
      expect(years.filter((y) => y >= 2990)).toEqual([2990, 2993]);
    });
  });
});

describe('getSummary (C-001)', () => {
  it('reads only published batches; a reconciled batch of the same year is ignored', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const y = await addYear(tx, 2990);
      await addExpense(tx, y.expense, { code: '65.02.03.01', credite: 1000n, plati: 800n });
      const other = await addBatch(tx, 'expense', 2990, 'reconciled');
      await addExpense(tx, other, { code: '65.02.03.01', credite: 999999n, plati: 999999n });
      const s = (await getSummary(tx, 2990))!;
      expect(s.kpi.bugetAprobat).toBe(1000n * LEI);
      expect(s.kpi.plati).toBe(800n * LEI);
    });
  });

  it('matches domains by longest prefix: 70.02.05 to Apă, the rest of 70.02 to Iluminat, unmapped to Necategorisit', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const y = await addYear(tx, 2990);
      await addExpense(tx, y.expense, { code: '70.02.05.01', credite: 100n, plati: 100n });
      await addExpense(tx, y.expense, { code: '70.02.50', credite: 300n, plati: 300n });
      await addExpense(tx, y.expense, { code: '99.02.01', credite: 600n, plati: 600n });
      const s = (await getSummary(tx, 2990))!;
      const byKey = Object.fromEntries(s.domenii.map((d) => [d.cheie, d]));
      expect(byKey.apa_canalizare_mediu!.realizat).toBe(100n * LEI);
      expect(byKey.iluminat_dezvoltare!.realizat).toBe(300n * LEI);
      expect(byKey.necategorisit!.realizat).toBe(600n * LEI);
      expect(byKey.necategorisit!.denumire).toBe('Necategorisit');
      // Share of the year's payments, in basis points.
      expect(byKey.iluminat_dezvoltare!.pondere).toBe(3000);
    });
  });

  it('computes the KPIs, Sold (încasări − plăți) and rates in basis points; credite 0 gives a null rate', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const y = await addYear(tx, 2990);
      await addExpense(tx, y.expense, { code: '65.02.03.01', credite: 2000n, plati: 910n });
      await addExpense(tx, y.expense, { code: '67.02.03', credite: 0n, plati: 90n });
      await addExpense(tx, y.expense, { titlu: '10', credite: 1500n, plati: 700n });
      await addExpense(tx, y.expense, { titlu: '71', credite: 500n, plati: 300n });
      await addRevenue(tx, y.revenue, '07.02.01.01', 1200n, 600n);
      await addRevenue(tx, y.revenue, '42.02.34', 800n, 900n);
      await addRevenue(tx, y.revenue, '37.02.03', -100n, -100n); // D-019: part of total încasări
      const s = (await getSummary(tx, 2990))!;
      expect(s.an).toBe(2990);
      expect(s.kpi.bugetAprobat).toBe(2000n * LEI);
      expect(s.kpi.plati).toBe(1000n * LEI);
      expect(s.kpi.rataExecutieCheltuieli).toBe(5000);
      expect(s.kpi.incasari).toBe(1400n * LEI);
      expect(s.kpi.rataExecutieVenituri).toBe(7368); // 1400 / 1900, rounded
      expect(s.kpi.sold).toBe(400n * LEI);
      const cultura = s.domenii.find((d) => d.cheie === 'educatie_cultura')!;
      expect(cultura.realizat).toBe(1000n * LEI);
      const sections = Object.fromEntries(s.kpi.platiPeSectiune.map((r) => [r.cheie, r]));
      expect(sections.functionare!.realizat).toBe(700n * LEI);
      expect(sections.investitii!.rataExecutie).toBe(6000);
      const sources = Object.fromEntries(s.kpi.incasariPeSursa.map((r) => [r.cheie, r]));
      expect(sources.taxe_locale!.realizat).toBe(600n * LEI);
      expect(sources.buget_de_stat!.realizat).toBe(900n * LEI);
      expect(sources.necategorisit!.realizat).toBe(-100n * LEI);
      expect(s.perLocuitor).toBeNull();
    });
  });

  it('gives an investment series for every published year', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      await addExpense(tx, a.expense, { titlu: '71', credite: 1000n, plati: 750n });
      const b = await addYear(tx, 2993);
      await addExpense(tx, b.expense, { titlu: '71', credite: 4000n, plati: 1000n });
      await addExpense(tx, b.expense, { titlu: '58', credite: 1000n, plati: 0n });
      const s = (await getSummary(tx, 2993))!;
      const series = s.investitii.filter((r) => r.an >= 2990).map((r) => [r.an, r.aprobat, r.realizat, r.rataExecutie]);
      expect(series).toEqual([
        [2990, 1000n * LEI, 750n * LEI, 7500],
        [2993, 5000n * LEI, 1000n * LEI, 2000],
      ]);
    });
  });

  it('returns null for a year that is not published, and defaults to the latest published year', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      await addYear(tx, 2990);
      await addYear(tx, 2993);
      expect(await getSummary(tx, 2991)).toBeNull();
      expect((await getSummary(tx, null))!.an).toBe(2993);
    });
  });

  it('shows per capita only when locality_stats has the population of the year', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const y = await addYear(tx, 2990);
      await addExpense(tx, y.expense, { code: '65.02.03.01', credite: 1000n, plati: 1000n });
      expect((await getSummary(tx, 2990))!.perLocuitor).toBeNull();
      await tx.insert(localityStats).values({ year: 2990, population: 3, populationSource: 'test' });
      const p = (await getSummary(tx, 2990))!.perLocuitor!;
      expect(p.populatie).toBe(3);
      expect(p.sursa).toBe('test');
      expect(p.plati).toBe(33333n); // 1000 lei / 3, rounded to the ban
    });
  });
});

describe('getSignals (C-002, D-010, D-019)', () => {
  async function twoYears(tx: Tx, pairs: [string, bigint, bigint][]) {
    await seedTaxonomy(tx);
    const a = await addYear(tx, 2990);
    const b = await addYear(tx, 2993);
    for (const [code, before, after] of pairs) {
      await addExpense(tx, a.expense, { code: `${code}.01`, credite: before, plati: before });
      await addExpense(tx, b.expense, { code: `${code}.01`, credite: after, plati: after });
    }
  }

  it('flags +31% as atentie and +51% as majora, compared with the previous published year', async () => {
    await inRollback(async (tx) => {
      await twoYears(tx, [
        ['65.02.03', 1000n, 1310n],
        ['67.02.03', 1000n, 1510n],
        ['68.02.05', 1000n, 1300n], // exactly +30%: no signal
        ['68.02.15', 1000n, 1500n], // exactly +50%: atentie only
      ]);
      const s = (await getSignals(tx, 2993))!;
      expect(s.fataDeAn).toBe(2990);
      const byCode = Object.fromEntries(s.variatii.map((v) => [v.cod, v]));
      expect(byCode['65.02.03']).toMatchObject({ nivel: 'atentie', variatie: 3100, diferenta: 310n * LEI, platiAnterior: 1000n * LEI, plati: 1310n * LEI });
      expect(byCode['67.02.03']).toMatchObject({ nivel: 'majora', variatie: 5100 });
      expect(byCode['68.02.05']).toBeUndefined();
      expect(byCode['68.02.15']).toMatchObject({ nivel: 'atentie', variatie: 5000 });
    });
  });

  it('marks 0 → X as nou, without a percentage; a missing middle year counts as 0', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      await addYear(tx, 2991);
      const c = await addYear(tx, 2993);
      // Present in 2990 and 2993, missing in 2991: compared with 2991 (0), never with 2990.
      await addExpense(tx, a.expense, { code: '65.02.50.01', credite: 5000n, plati: 5000n });
      await addExpense(tx, c.expense, { code: '65.02.50.01', credite: 100n, plati: 100n });
      const s = (await getSignals(tx, 2993))!;
      expect(s.fataDeAn).toBe(2991);
      expect(s.variatii.find((v) => v.cod === '65.02.50')).toMatchObject({
        nivel: 'nou',
        variatie: null,
        platiAnterior: 0n,
        diferenta: 100n * LEI,
      });
    });
  });

  it('groups by subchapter; a chapter without subchapters is its own subchapter; names come from the subchapter row', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addExpense(tx, a.expense, { code: '65.02.03.01', plati: 100n });
      await addExpense(tx, a.expense, { code: '65.02.03.02', plati: 100n });
      await addExpense(tx, b.expense, { code: '65.02.03', name: 'Invatamant prescolar si primar', leaf: false });
      await addExpense(tx, b.expense, { code: '65.02.03.01', plati: 151n });
      await addExpense(tx, b.expense, { code: '65.02.03.02', plati: 151n });
      await addExpense(tx, a.expense, { code: '55.02', plati: 100n });
      await addExpense(tx, b.expense, { code: '55.02', name: 'TRANZACTII PRIVIND DATORIA PUBLICA', plati: 200n });
      const s = (await getSignals(tx, 2993))!;
      expect(s.variatii.find((v) => v.cod === '65.02.03')).toMatchObject({
        nivel: 'majora',
        denumire: 'Invatamant prescolar si primar',
        plati: 302n * LEI,
      });
      expect(s.variatii.find((v) => v.cod === '55.02')).toMatchObject({ nivel: 'majora', variatie: 10000 });
    });
  });

  it('lists low execution: 0% as zero, under 10% as sub10, never when credite are 0', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const y = await addYear(tx, 2990);
      await addExpense(tx, y.expense, { code: '83.02.03.30', credite: 100000n, plati: 0n });
      await addExpense(tx, y.expense, { code: '70.02.07.01', credite: 10000n, plati: 999n });
      await addExpense(tx, y.expense, { code: '70.02.50.01', credite: 10000n, plati: 1000n }); // exactly 10%
      await addExpense(tx, y.expense, { code: '66.02.50.50', credite: 0n, plati: 0n });
      const s = (await getSignals(tx, 2990))!;
      expect(s.fataDeAn).toBeNull();
      expect(s.variatii).toEqual([]);
      const byCode = Object.fromEntries(s.executieScazuta.map((v) => [v.cod, v]));
      expect(byCode['83.02.03']).toMatchObject({ nivel: 'zero', rataExecutie: 0, credite: 100000n * LEI });
      expect(byCode['70.02.07']).toMatchObject({ nivel: 'sub10', rataExecutie: 999 });
      expect(byCode['70.02.50']).toBeUndefined();
      expect(byCode['66.02.50']).toBeUndefined();
    });
  });

  it('returns null for a year that is not published', async () => {
    await inRollback(async (tx) => {
      expect(await getSignals(tx, 2992)).toBeNull();
    });
  });
});

describe('getComparison (C-003)', () => {
  it('computes the variation with LAG and labels the year it compares with', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addExpense(tx, a.expense, { code: '84.02.03.01', credite: 2000n, plati: 1000n });
      await addExpense(tx, b.expense, { code: '84.02.03.01', credite: 2000n, plati: 1500n });
      const c = await getComparison(tx, 'domeniu', 'lei');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const roads = c.randuri.find((r) => r.cheie === 'drumuri_transport')!;
      const years = roads.ani.filter((v) => v.an >= 2990);
      expect(years.map((v) => [v.an, v.realizat, v.variatie, v.fataDeAn, v.rataExecutie])).toEqual([
        [2990, 1000n * LEI, null, null, 5000],
        [2993, 1500n * LEI, 5000, 2990, 7500],
      ]);
      const totals = c.totaluri.filter((v) => v.an >= 2990);
      expect(totals.map((v) => [v.an, v.realizat, v.variatie])).toEqual([
        [2990, 1000n * LEI, null],
        [2993, 1500n * LEI, 5000],
      ]);
    });
  });

  it('keeps moved chapters comparable and shows the FEADR / PNRR notes only in the year they matched', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addRevenue(tx, a.revenue, '48.02.04.01', 100n, 100n);
      await addRevenue(tx, b.revenue, '48.02.04.01', 50n, 50n);
      await addRevenue(tx, b.revenue, '45.02.53.01', 100n, 100n);
      await addRevenue(tx, b.revenue, '43.02.49.01', 30n, 30n);
      const c = await getComparison(tx, 'sursa', 'lei');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const eu = c.randuri.find((r) => r.cheie === 'fonduri_europene')!;
      const [y0, y1] = eu.ani.filter((v) => v.an >= 2990);
      expect(y0!.realizat).toBe(100n * LEI);
      expect(y0!.note).toEqual([]);
      expect(y1!.realizat).toBe(180n * LEI);
      expect(y1!.note.some((n) => n.includes('FEADR') && n.includes('45.02.53'))).toBe(true);
      expect(y1!.note.some((n) => n.includes('43.02.49'))).toBe(true);
    });
  });

  it('groups by chapter with the chapter name and the code as key', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      await addExpense(tx, a.expense, { code: '65.02', name: 'INVATAMANT', leaf: false });
      await addExpense(tx, a.expense, { code: '65.02.03.01', credite: 10n, plati: 10n });
      await addExpense(tx, a.expense, { code: '65.02.04.01', credite: 20n, plati: 20n });
      const c = await getComparison(tx, 'capitol', 'lei');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const ch = c.randuri.find((r) => r.cheie === '65.02')!;
      expect(ch.denumire).toBe('INVATAMANT');
      expect(ch.ani.find((v) => v.an === 2990)!.realizat).toBe(30n * LEI);
    });
  });

  it('per capita needs the population of every published year', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      await addExpense(tx, a.expense, { code: '65.02.03.01', credite: 1000n, plati: 1000n });
      // Other published years in the test database (none in CI) would also need a population.
      const years = await listPublishedYears(tx);
      for (const year of years.filter((y) => y !== 2990)) {
        await tx.insert(localityStats).values({ year, population: 1, populationSource: 'test' }).onConflictDoNothing();
      }
      expect(await getComparison(tx, 'domeniu', 'per-locuitor')).toBe('populatie_lipsa');
      await tx.insert(localityStats).values({ year: 2990, population: 4, populationSource: 'test' });
      const c = await getComparison(tx, 'domeniu', 'per-locuitor');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const cultura = c.randuri.find((r) => r.cheie === 'educatie_cultura')!;
      expect(cultura.ani.find((v) => v.an === 2990)!.realizat).toBe(25000n); // 1000 lei / 4
    });
  });
});

describe('real files (data/raw)', () => {
  it('domain sums equal the functional 50.02 total and source sums equal the revenue total row', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      for (const year of [2022, 2024, 2025]) {
        for (const [prefix, kind] of [['cheltuieli', 'expense'], ['venituri', 'revenue']] as const) {
          const filename = `${prefix}${year}.xlsx`;
          const outcome = await importBudgetFile(tx, {
            data: readFileSync(`data/raw/${filename}`),
            filename,
            format: 'xlsx',
            fiscalYear: year,
            layout: kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
          });
          const [batch] = await tx.select().from(importBatches).where(eq(importBatches.id, outcome.importId));
          if (batch!.status !== 'published') expect(await publishBatch(tx, outcome.importId, '')).toMatchObject({ published: true });
        }
      }
      for (const year of [2022, 2024, 2025]) {
        const s = (await getSummary(tx, year))!;
        const [exp] = await tx.execute<{ c: string; p: string }>(sql`
          SELECT l.credite_bugetare_definitive::text c, l.plati_efectuate::text p
          FROM expense_lines l JOIN import_batches b ON b.id = l.import_id
          WHERE b.status = 'published' AND b.kind = 'expense' AND b.fiscal_year = ${year}
            AND l.block = 'functional' AND l.functional_code = '50.02'`).then((r) => r.rows);
        const [rev] = await tx.execute<{ i: string }>(sql`
          SELECT l.incasari_realizate::text i
          FROM revenue_lines l JOIN import_batches b ON b.id = l.import_id
          WHERE b.status = 'published' AND b.kind = 'revenue' AND b.fiscal_year = ${year}
            AND l.capitol = '0001'`).then((r) => r.rows);
        const sum = (rows: { realizat: bigint }[]) => rows.reduce((t, r) => t + r.realizat, 0n);
        expect(s.kpi.bugetAprobat).toBe(BigInt(exp!.c));
        expect(sum(s.domenii)).toBe(BigInt(exp!.p));
        expect(sum(s.kpi.platiPeSectiune)).toBe(BigInt(exp!.p));
        expect(sum(s.kpi.incasariPeSursa)).toBe(BigInt(rev!.i));
        expect(s.kpi.sold).toBe(BigInt(rev!.i) - BigInt(exp!.p));
      }
      const signals = (await getSignals(tx, 2024))!;
      expect(signals.fataDeAn).toBe(2022);
    });
  });
});

describe('review of PR #8', () => {
  it('finding 1: a variation above 2^31 basis points does not fail the query', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addExpense(tx, a.expense, { code: '65.02.03.01', credite: 1n, plati: 1n });
      await addExpense(tx, b.expense, { code: '65.02.03.01', credite: 3_000_000n, plati: 3_000_000n });
      const s = (await getSignals(tx, 2993))!;
      expect(s.variatii.find((v) => v.cod === '65.02.03')).toMatchObject({ nivel: 'majora', variatie: 29_999_990_000 });
      const c = await getComparison(tx, 'capitol', 'lei');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      expect(c.randuri.find((r) => r.cheie === '65.02')!.ani.find((v) => v.an === 2993)!.variatie).toBe(29_999_990_000);
      expect((await getSummary(tx, 2993))!.kpi.plati).toBe(3_000_000n * LEI);
    });
  });

  it('finding 2: per capita keeps the rates of the lei view and compares unrounded values', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addExpense(tx, a.expense, { code: '65.02.03.01', credite: 20n, plati: 20n });
      await addExpense(tx, b.expense, { code: '65.02.03.01', credite: 80n, plati: 40n });
      for (const year of await listPublishedYears(tx)) {
        await tx.insert(localityStats).values({ year, population: 5000, populationSource: 'test' }).onConflictDoNothing();
      }
      const c = await getComparison(tx, 'domeniu', 'per-locuitor');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const y = c.randuri.find((r) => r.cheie === 'educatie_cultura')!.ani.find((v) => v.an === 2993)!;
      expect(y.realizat).toBe(1n); // 4000 bani / 5000 people, rounded for display
      expect(y.variatie).toBe(10000); // +100%, as in lei (20 → 40 lei, same population)
      expect(y.rataExecutie).toBe(5000); // 40 / 80, as in lei
    });
  });

  it('finding 6: with no published year, per capita is an empty comparison, not populatie_lipsa', async () => {
    await inRollback(async (tx) => {
      await tx.update(importBatches).set({ status: 'reconciled', publishedAt: null }).where(eq(importBatches.status, 'published'));
      expect(await listPublishedYears(tx)).toEqual([]);
      const c = await getComparison(tx, 'domeniu', 'per-locuitor');
      expect(c).not.toBe('populatie_lipsa');
      if (c === 'populatie_lipsa') return;
      expect(c.ani).toEqual([]);
      expect(c.randuri).toEqual([]);
    });
  });
});

describe('comparisonCsv on getComparison (D-028, C-008)', () => {
  it('writes the totals and the variation SQL computed, and every category of the axis', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const a = await addYear(tx, 2990);
      const b = await addYear(tx, 2993);
      await addExpense(tx, a.expense, { code: '84.02.03.01', credite: 2000n, plati: 1000n });
      await addExpense(tx, b.expense, { code: '84.02.03.01', credite: 2000n, plati: 1500n });
      const c = await getComparison(tx, 'domeniu', 'lei');
      if (c === 'populatie_lipsa') throw new Error('unexpected');
      const lines = comparisonCsv(c).split('\r\n');
      expect(lines).toContain('2993;domeniu;drumuri_transport;Drumuri si Transport;2000;1500;75;50');
      expect(lines).toContain('2990;domeniu;drumuri_transport;Drumuri si Transport;2000;1000;50;');
      const totals = c.totaluri.filter((v) => v.an === 2993)[0]!;
      expect(lines.some((l) => l.startsWith(`2993;domeniu;;Total;${totals.aprobat / 100n};${totals.realizat / 100n};`))).toBe(true);
      for (const r of c.randuri) expect(lines.filter((l) => l.split(';')[2] === r.cheie)).toHaveLength(c.ani.length);
    });
  });
});
