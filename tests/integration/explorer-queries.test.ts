// Explorer, CSV export and search queries (C-004..C-006, D-009, D-011, D-021, Q-006) on a real
// PostgreSQL 16. Every test rolls back. Synthetic data uses the years 2990-2993.
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { getExplorer, getExplorerLines, searchLines, type ExplorerSelection } from '../../src/db/explorer-queries';
import { budgetTaxonomyMapping, expenseLines, importBatches, revenueLines } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

const LEI = 100n;
let seq = 0;
let row = 0;

async function addBatch(tx: Tx, kind: 'expense' | 'revenue', year: number, status: 'published' | 'reconciled' = 'published') {
  seq += 1;
  const [b] = await tx
    .insert(importBatches)
    .values({
      kind,
      fiscalYear: year,
      sourceFilename: 'test.xlsx',
      sourceSha256: `e${String(seq).padStart(63, '0')}`,
      columnLayout: kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
      status,
      reconciliationStatus: 'exact_match',
      reconciledAt: new Date(),
      publishedAt: status === 'published' ? new Date() : null,
    })
    .returning({ id: importBatches.id });
  return b!.id;
}
const addYear = async (tx: Tx, year: number) => ({ expense: await addBatch(tx, 'expense', year), revenue: await addBatch(tx, 'revenue', year) });

/** A functional line; `leaf: false` for a parent row that only carries the name. */
async function fn(tx: Tx, importId: number, code: string, name: string, credite: bigint, plati: bigint, opts: { leaf?: boolean; summary?: boolean } = {}) {
  row += 1;
  await tx.insert(expenseLines).values({
    importId,
    sourceRow: row,
    block: 'functional',
    functionalCode: code,
    name,
    isSummary: opts.summary ?? false,
    isLeaf: opts.leaf ?? true,
    crediteBugetareDefinitive: credite * LEI,
    platiEfectuate: plati * LEI,
  });
}
/** A mixed-block line: chapter × economic code (Capitol → Titlu → Articol → Alineat). */
async function mixed(tx: Tx, importId: number, capitol: string, economic: string | null, name: string, credite: bigint, plati: bigint, leaf = true) {
  row += 1;
  const parts = economic ? economic.split('.') : [];
  await tx.insert(expenseLines).values({
    importId,
    sourceRow: row,
    block: 'mixed',
    functionalCode: capitol,
    economicCode: economic,
    titlu: parts[0] ?? null,
    articol: parts[1] ?? null,
    alineat: parts[2] ?? null,
    name,
    isSummary: false,
    isLeaf: leaf,
    crediteBugetareDefinitive: credite * LEI,
    platiEfectuate: plati * LEI,
  });
}
async function revenue(tx: Tx, importId: number, code: string, name: string, prevederi: bigint, incasari: bigint) {
  row += 1;
  await tx.insert(revenueLines).values({
    importId,
    sourceRow: row,
    functionalCode: code,
    name,
    isSummary: false,
    isLeaf: true,
    prevederiDefinitive: prevederi * LEI,
    incasariRealizate: incasari * LEI,
  });
}

/** 2990: Apă (70.02.05 and 74.02) and Iluminat (the rest of 70.02), both blocks. */
async function year2990(tx: Tx) {
  await seedTaxonomy(tx);
  const y = await addYear(tx, 2990);
  await fn(tx, y.expense, '70.02', 'LOCUINTE, SERVICII SI DEZVOLTARE PUBLICA', 0n, 0n, { leaf: false });
  await fn(tx, y.expense, '70.02.05', 'Alimentare cu apa si amenajari hidrotehnice', 0n, 0n, { leaf: false });
  await fn(tx, y.expense, '70.02.05.01', 'Alimentare cu apă', 200n, 50n);
  await fn(tx, y.expense, '70.02.50', 'Alte servicii in domeniile locuintelor', 1000n, 800n);
  await fn(tx, y.expense, '70.02.07', 'Alimentare cu gaze naturale in localitati', 500n, 0n);
  await fn(tx, y.expense, '74.02', 'PROTECTIA MEDIULUI', 0n, 0n, { leaf: false });
  await fn(tx, y.expense, '74.02.05', 'Salubritate si gestiunea deseurilor', 0n, 0n, { leaf: false });
  await fn(tx, y.expense, '74.02.05.01', 'Salubritate', 400n, 100n);
  await fn(tx, y.expense, '74.02.06', 'Canalizarea si tratarea apelor reziduale', 100n, 50n);
  await fn(tx, y.expense, '50.02', 'TOTAL CHELTUIELI', 2200n, 1000n, { leaf: false, summary: true });

  await mixed(tx, y.expense, '70.02', null, 'LOCUINTE, SERVICII SI DEZVOLTARE PUBLICA', 0n, 0n, false);
  await mixed(tx, y.expense, '70.02', '20', 'TITLUL II BUNURI SI SERVICII', 0n, 0n, false);
  await mixed(tx, y.expense, '70.02', '20.01', 'Bunuri si servicii', 0n, 0n, false);
  await mixed(tx, y.expense, '70.02', '20.01.03', 'Incalzit, iluminat si forta motrica', 700n, 600n);
  await mixed(tx, y.expense, '70.02', '20.02', 'Reparatii curente', 100n, 50n);
  await mixed(tx, y.expense, '70.02', '71', 'TITLUL XV ACTIVE NEFINANCIARE', 0n, 0n, false);
  await mixed(tx, y.expense, '70.02', '71.01', 'Active fixe', 0n, 0n, false);
  await mixed(tx, y.expense, '70.02', '71.01.01', 'Constructii', 900n, 200n);
  await mixed(tx, y.expense, '74.02', null, 'PROTECTIA MEDIULUI', 0n, 0n, false);
  await mixed(tx, y.expense, '74.02', '20', 'TITLUL II BUNURI SI SERVICII', 0n, 0n, false);
  await mixed(tx, y.expense, '74.02', '20.30', 'Alte cheltuieli', 500n, 150n);
  await mixed(tx, y.expense, '74.02', '85', 'Titlul XXI PLATI EFECTUATE IN ANII PRECEDENTI', 0n, 0n, false);
  await mixed(tx, y.expense, '74.02', '85.01.01', 'Plati efectuate in anii precedenti', 0n, -10n);

  await revenue(tx, y.revenue, '07.02.01.01', 'Impozit pe clădiri de la persoane fizice', 300n, 250n);
  return y;
}

const sel = (s: Partial<ExplorerSelection>): ExplorerSelection => ({
  an: 2990,
  view: 'functional',
  domeniu: null,
  cod: null,
  titlu: null,
  sectiune: null,
  ...s,
});
const explorer = async (tx: Tx, s: Partial<ExplorerSelection>) => {
  const e = await getExplorer(tx, sel(s));
  if (typeof e === 'string') throw new Error(e);
  return e;
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

describe('getExplorer: functional view (C-004, Q-006)', () => {
  it('sums the detail lines per domain from the published batch only; summary and parent rows are not counted', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const other = await addBatch(tx, 'expense', 2990, 'reconciled');
      await fn(tx, other, '70.02.50', 'ignored', 999n, 999n);
      const e = await explorer(tx, {});
      expect(e.an).toBe(2990);
      expect(e.nivel).toBe('domeniu');
      const byKey = Object.fromEntries(e.copii.map((c) => [c.cheie, c]));
      expect(byKey.iluminat_dezvoltare).toMatchObject({ realizat: 800n * LEI, aprobat: 1500n * LEI, rataExecutie: 5333 });
      expect(byKey.apa_canalizare_mediu).toMatchObject({ realizat: 200n * LEI, aprobat: 700n * LEI });
      expect(e.total.realizat).toBe(1000n * LEI);
      expect(e.totalAn).toBe(1000n * LEI);
    });
  });

  it('splits 70.02 between Apă (70.02.05) and Iluminat, with the names from the file and the 70.02.05 note', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const apa = await explorer(tx, { domeniu: 'apa_canalizare_mediu' });
      expect(apa.nivel).toBe('capitol');
      expect(apa.copii.map((c) => [c.cod, c.denumire, c.realizat])).toEqual([
        ['74.02', 'PROTECTIA MEDIULUI', 150n * LEI],
        ['70.02', 'LOCUINTE, SERVICII SI DEZVOLTARE PUBLICA', 50n * LEI],
      ]);
      const c7002 = apa.copii.find((c) => c.cod === '70.02')!;
      expect(c7002.linieUnica).toEqual({ cod: '70.02.05.01', denumire: 'Alimentare cu apă' });
      expect(c7002.note).toEqual([expect.stringContaining('70.02.05')]);
      const ilum = await explorer(tx, { domeniu: 'iluminat_dezvoltare', cod: '70.02' });
      expect(ilum.nivel).toBe('subcapitol');
      expect(ilum.copii.map((c) => [c.cod, c.realizat])).toEqual([
        ['70.02.50', 800n * LEI],
        ['70.02.07', 0n],
      ]);
      expect(ilum.copii.find((c) => c.cod === '70.02.07')!.rataExecutie).toBe(0);
      expect(ilum.cale.map((c) => c.denumire)).toEqual(['Toate cheltuielile', 'Iluminat Public și Dezvoltare Locală', 'LOCUINTE, SERVICII SI DEZVOLTARE PUBLICA']);
    });
  });

  it('answers nivel_inexistent for a path that is not in the year, an_nepublicat for a year that is not published', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      expect(await getExplorer(tx, sel({ domeniu: 'drumuri_transport' }))).toBe('nivel_inexistent');
      expect(await getExplorer(tx, sel({ domeniu: 'apa_canalizare_mediu', cod: '74.02.06' }))).toBe('nivel_inexistent');
      expect(await getExplorer(tx, sel({ an: 2991 }))).toBe('an_nepublicat');
    });
  });
});

describe('getExplorer: economic view (C-004, Q-006)', () => {
  it('goes Capitol → Titlu → Articol on the mixed block; a negative line stays in the list', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const root = await explorer(tx, { view: 'economic' });
      expect(root.nivel).toBe('capitol');
      expect(root.copii.map((c) => [c.cod, c.culoare, c.realizat])).toEqual([
        ['70.02', 'iluminat_dezvoltare', 850n * LEI],
        ['74.02', 'apa_canalizare_mediu', 140n * LEI],
      ]);
      const titles = await explorer(tx, { view: 'economic', cod: '74.02' });
      expect(titles.copii.map((c) => [c.cod, c.denumire, c.culoare, c.realizat])).toEqual([
        ['20', 'TITLUL II BUNURI SI SERVICII', 'functionare', 150n * LEI],
        ['85', 'Titlul XXI PLATI EFECTUATE IN ANII PRECEDENTI', 'functionare', -10n * LEI],
      ]);
      const articles = await explorer(tx, { view: 'economic', cod: '70.02', titlu: '20' });
      expect(articles.nivel).toBe('articol');
      expect(articles.copii.map((c) => [c.cod, c.denumire, c.realizat])).toEqual([
        ['20.01', 'Bunuri si servicii', 600n * LEI],
        ['20.02', 'Reparatii curente', 50n * LEI],
      ]);
    });
  });

  it('filters Funcționare / Investiții by the titlu (D-009 section axis)', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const inv = await explorer(tx, { view: 'economic', sectiune: 'investitii' });
      expect(inv.copii.map((c) => [c.cod, c.realizat])).toEqual([['70.02', 200n * LEI]]);
      const op = await explorer(tx, { view: 'economic', cod: '70.02', sectiune: 'functionare' });
      expect(op.copii.map((c) => c.cod)).toEqual(['20']);
      expect(op.totalAn).toBe(1000n * LEI); // the year's payments, not the filtered ones
    });
  });
});

describe('getExplorerLines (C-005, Q-004, D-021)', () => {
  it('lists the detail lines under the current node with their own rates', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const f = await getExplorerLines(tx, sel({ domeniu: 'iluminat_dezvoltare', cod: '70.02' }));
      if (typeof f === 'string') throw new Error(f);
      expect(f.linii).toEqual([
        { an: 2990, cod: '70.02.50', denumire: 'Alte servicii in domeniile locuintelor', titluEconomic: null, aprobat: 1000n * LEI, realizat: 800n * LEI, rataExecutie: 8000 },
        { an: 2990, cod: '70.02.07', denumire: 'Alimentare cu gaze naturale in localitati', titluEconomic: null, aprobat: 500n * LEI, realizat: 0n, rataExecutie: 0 },
      ]);
      const e = await getExplorerLines(tx, sel({ view: 'economic', cod: '74.02' }));
      if (typeof e === 'string') throw new Error(e);
      expect(e.linii.map((l) => [l.cod, l.titluEconomic, l.realizat, l.rataExecutie])).toEqual([
        ['74.02', '20.30', 150n * LEI, 3000],
        ['74.02', '85.01.01', -10n * LEI, null],
      ]);
      expect(await getExplorerLines(tx, sel({ domeniu: 'drumuri_transport' }))).toBe('nivel_inexistent');
    });
  });
});

describe('searchLines (C-006, D-021)', () => {
  it('ignores case and diacritics, on functional expense and revenue lines, grouped by published year', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      for (const q of ['ALIMENTARE CU APA', 'alimentare cu apă', 'Alimentare Cu Apa']) {
        const r = await searchLines(tx, q);
        const y = r.ani.find((a) => a.an === 2990)!;
        expect(y.rezultate.map((x) => x.cod)).toEqual(['70.02.05.01', '70.02.05']);
      }
      const taxes = (await searchLines(tx, 'cladiri')).ani.find((a) => a.an === 2990)!;
      expect(taxes.rezultate).toEqual([
        { tip: 'venituri', cod: '07.02.01.01', denumire: 'Impozit pe clădiri de la persoane fizice', aprobat: 300n * LEI, realizat: 250n * LEI, rataExecutie: 8333, explorator: null },
      ]);
    });
  });

  it('links an expense line to its parent level in the explorer, selected', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const y = (await searchLines(tx, 'salubritate')).ani.find((a) => a.an === 2990)!;
      expect(y.rezultate.map((r) => [r.cod, r.explorator])).toEqual([
        ['74.02.05.01', { domeniu: 'apa_canalizare_mediu', cod: '74.02.05', sel: '74.02.05.01' }],
        ['74.02.05', { domeniu: 'apa_canalizare_mediu', cod: '74.02', sel: '74.02.05' }],
      ]);
      const chapter = (await searchLines(tx, 'protectia mediului')).ani.find((a) => a.an === 2990)!;
      expect(chapter.rezultate[0]!.explorator).toEqual({ domeniu: 'apa_canalizare_mediu', cod: null, sel: '74.02' });
    });
  });

  it('excludes the mixed block and summary rows', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      expect((await searchLines(tx, 'reparatii')).ani.find((a) => a.an === 2990)!.total).toBe(0);
      expect((await searchLines(tx, 'total cheltuieli')).ani.find((a) => a.an === 2990)!.total).toBe(0);
    });
  });

  it('treats %, _ and quotes as text, never as SQL or a pattern', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      for (const q of ['%%%', '___', "'; DROP TABLE expense_lines; --", 'a\\%']) {
        const y = (await searchLines(tx, q)).ani.find((a) => a.an === 2990)!;
        expect(y.total, q).toBe(0);
      }
      expect((await tx.select().from(expenseLines).limit(1)).length).toBe(1);
    });
  });

  it('returns at most 50 results per year with the total count; every published year is listed', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const y2 = await addYear(tx, 2991);
      for (let i = 0; i < 55; i += 1) await fn(tx, y2.expense, `65.02.${String(i).padStart(2, '0')}`, `Scoala nr. ${i}`, 10n, BigInt(i));
      const r = await searchLines(tx, 'școala');
      const y2991 = r.ani.find((a) => a.an === 2991)!;
      expect(y2991.total).toBe(55);
      expect(y2991.rezultate).toHaveLength(50);
      expect(y2991.rezultate[0]!.realizat).toBe(54n * LEI); // largest payments first
      expect(r.ani.find((a) => a.an === 2990)!.total).toBe(0);
      expect(r.ani.map((a) => a.an)).toEqual([...r.ani.map((a) => a.an)].sort((a, b) => b - a)); // newest year first
    });
  });
});

describe('searchLines for the CSV (D-028, C-007)', () => {
  it('returns every match, with no 50 cap, when the limit is null; the total stays the same', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const y2 = await addYear(tx, 2991);
      for (let i = 0; i < 55; i += 1) await fn(tx, y2.expense, `65.02.${String(i).padStart(2, '0')}`, `Scoala nr. ${i}`, 10n, BigInt(i));
      const all = (await searchLines(tx, 'școala', { limit: null })).ani.find((a) => a.an === 2991)!;
      expect(all.total).toBe(55);
      expect(all.rezultate).toHaveLength(55);
      expect(all.rezultate[0]!.realizat).toBe(54n * LEI);
      expect(all.rezultate.at(-1)!.realizat).toBe(0n);
    });
  });

  it('lists only published years', async () => {
    await inRollback(async (tx) => {
      await year2990(tx);
      const hidden = await addBatch(tx, 'expense', 2992, 'reconciled');
      await addBatch(tx, 'revenue', 2992, 'reconciled');
      await fn(tx, hidden, '65.02.01', 'Scoala nepublicata', 10n, 10n);
      const r = await searchLines(tx, 'nepublicata', { limit: null });
      expect(r.ani.some((a) => a.an === 2992)).toBe(false);
      expect(r.ani.every((a) => a.total === 0)).toBe(true);
    });
  });
});

describe('searchLines: words split across lines in the file (Q-007, plan "Polish after the live check")', () => {
  it('finds "dezvol- tare" by "dezvoltare" and keeps the name as in the file', async () => {
    await inRollback(async (tx) => {
      const y = await year2990(tx);
      const name = 'Varsaminte din sectiunea de functionare pentru finantarea sectiunii de dezvol- tare a bugetului local';
      await revenue(tx, y.revenue, '37.02.03', name, 0n, -5n);
      for (const q of ['dezvoltare a bugetului', 'dezvol- tare', 'dezvol']) {
        const hits = (await searchLines(tx, q)).ani.find((a) => a.an === 2990)!.rezultate.filter((r) => r.cod === '37.02.03');
        expect(hits.map((r) => r.denumire), q).toEqual([name]);
      }
    });
  });
});

describe('review of PR #11', () => {
  it('finding 4: a code deeper than a paragraph links to its subchapter with the paragraph selected', async () => {
    await inRollback(async (tx) => {
      const y = await year2990(tx);
      await fn(tx, y.expense, '74.02.05.01.03', 'Colectare selectiva', 10n, 5n);
      const hit = (await searchLines(tx, 'colectare selectiva')).ani.find((a) => a.an === 2990)!.rezultate[0]!;
      expect(hit.explorator).toEqual({ domeniu: 'apa_canalizare_mediu', cod: '74.02.05', sel: '74.02.05.01' });
    });
  });

  it('finding 6: the year total and the domains count the same lines (a functional line with no code is in neither)', async () => {
    await inRollback(async (tx) => {
      const y = await year2990(tx);
      row += 1;
      await tx.insert(expenseLines).values({
        importId: y.expense, sourceRow: row, block: 'functional', functionalCode: null, name: 'fără cod',
        isSummary: false, isLeaf: true, crediteBugetareDefinitive: 0n, platiEfectuate: 999n * LEI,
      });
      const e = await explorer(tx, {});
      expect(e.totalAn).toBe(e.total.realizat);
      expect(e.copii.reduce((t, c) => t + (c.ponderePlati ?? 0), 0)).toBe(10000);
    });
  });
});

describe('seedTaxonomy fills the 70.02.05 note on an existing mapping, never overwriting one', () => {
  it('sets a missing note and keeps an edited one', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      await tx.update(budgetTaxonomyMapping).set({ note: null }).where(eq(budgetTaxonomyMapping.codePrefix, '70.02.05'));
      await tx.update(budgetTaxonomyMapping).set({ note: 'nota editată' }).where(eq(budgetTaxonomyMapping.codePrefix, '43.02.49'));
      await seedTaxonomy(tx);
      const note = async (prefix: string) =>
        (await tx.select({ note: budgetTaxonomyMapping.note }).from(budgetTaxonomyMapping).where(eq(budgetTaxonomyMapping.codePrefix, prefix)))[0]!.note;
      expect(await note('70.02.05')).toBe(
        'Alimentarea cu apă (70.02.05) este numărată la „Apă, Canalizare și Mediu”; restul capitolului 70.02 la „Iluminat Public și Dezvoltare Locală”.',
      );
      expect(await note('43.02.49')).toBe('nota editată');
    });
  });
});
