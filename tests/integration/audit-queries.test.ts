// DS-005 /audit (D-016, D-026) on a real PostgreSQL 16: the reconciliation reports of the
// published batches, the lines matched to the taxonomy, and the originals read back through
// FileStorageService by the batch's sha256. Every test rolls back; files in a temporary folder.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { and, eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getAuditYears, getTaxonomyLines, readPublishedOriginal } from '../../src/db/audit-queries';
import type { Tx } from '../../src/db/client';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { importBatches, reconciliationChecks } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { importOriginal, storeUpload } from '../../src/db/upload';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { CONTENT_TYPE, filesystemStorage, originalFileKey } from '../../src/server/file-storage';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();
const root = mkdtempSync(join(tmpdir(), 'audit-test-'));
const storage = filesystemStorage(root);
const raw = (name: string) => new Uint8Array(readFileSync(`data/raw/${name}`));
const sha = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});
afterAll(async () => {
  await pool.end();
  rmSync(root, { recursive: true, force: true });
});

/** Imports a real file of data/raw (or finds the batch already there) and publishes it. */
async function publishRaw(tx: Tx, name: string, kind: 'expense' | 'revenue', year: number): Promise<number> {
  const outcome = await importBudgetFile(tx, {
    data: raw(name),
    filename: name,
    format: 'xlsx',
    fiscalYear: year,
    layout: kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
  });
  const result = await publishBatch(tx, outcome.importId, '');
  if (!result.published && result.reason !== 'not_reconciled') throw new Error(`${name}: ${result.reason}`);
  return outcome.importId;
}

/** Only the years this suite publishes; other published data of the test database is ignored. */
const year = async (tx: Tx, an: number) => (await getAuditYears(tx)).find((y) => y.an === an);

describe('getAuditYears (D-004, D-018)', () => {
  it('the real 2025 report: totals reported and computed, number of checks, no differences, date', async () => {
    await inRollback(async (tx) => {
      await publishRaw(tx, 'cheltuieli2025.xlsx', 'expense', 2025);
      await publishRaw(tx, 'venituri2025.xlsx', 'revenue', 2025);
      const y = await year(tx, 2025);
      expect(y!.files.map((f) => [f.kind, f.filename])).toEqual([
        ['expense', 'cheltuieli2025.xlsx'],
        ['revenue', 'venituri2025.xlsx'],
      ]);
      const [expense, revenue] = y!.files;
      expect(expense!.reconciliationStatus).toBe('exact_match');
      expect(expense!.checkCount).toBe(1665);
      expect(revenue!.checkCount).toBe(224);
      expect(expense!.totals).toEqual([
        { column: 'credite_bugetare_definitive', reported: 4825849000n, computed: 4825849000n, difference: 0n },
        { column: 'plati_efectuate', reported: 2194027900n, computed: 2194027900n, difference: 0n },
      ]);
      expect(revenue!.totals).toEqual([
        { column: 'prevederi_definitive', reported: 4696591000n, computed: 4696591000n, difference: 0n },
        { column: 'incasari_realizate', reported: 2078296100n, computed: 2078296100n, difference: 0n },
      ]);
      expect(expense!.differences).toEqual([]);
      expect(expense!.justification).toBeNull();
      expect(expense!.publishedAt).toBeInstanceOf(Date);
    });
  });

  it('a non-zero difference comes with its explanation type; the justification is the admin’s', async () => {
    await inRollback(async (tx) => {
      const id = await publishRaw(tx, 'venituri2024.xlsx', 'revenue', 2024);
      await tx.insert(reconciliationChecks).values({
        importId: id,
        checkKind: 'parent_vs_children',
        block: 'functional',
        code: '42.02',
        sourceRow: 77,
        amountColumn: 'incasari_realizate',
        reportedBani: 100050n,
        computedBani: 100000n,
        differenceBani: 50n,
        status: 'rounded_match',
        possibleExplanation: 'rounding',
      });
      await tx.update(importBatches).set({ justification: 'Rotunjire la leu întreg în documentul sursă.' }).where(eq(importBatches.id, id));
      const revenue = (await year(tx, 2024))!.files.find((f) => f.kind === 'revenue')!;
      expect(revenue.differences).toEqual([
        expect.objectContaining({ code: '42.02', amountColumn: 'incasari_realizate', differenceBani: 50n, possibleExplanation: 'rounding' }),
      ]);
      expect(revenue.justification).toBe('Rotunjire la leu întreg în documentul sursă.');
    });
  });

  it('an unpublished batch is not reported', async () => {
    await inRollback(async (tx) => {
      const outcome = await importBudgetFile(tx, { data: raw('venituri2022.xlsx'), filename: 'venituri2022.xlsx', format: 'xlsx', fiscalYear: 2022, layout: REVENUE_LAYOUT });
      await tx.update(importBatches).set({ status: 'reconciled', publishedAt: null }).where(and(eq(importBatches.kind, 'revenue'), eq(importBatches.fiscalYear, 2022)));
      const files = (await year(tx, 2022))?.files ?? [];
      expect(files.some((f) => f.kind === 'revenue')).toBe(false);
      expect(outcome.importId).toBeGreaterThan(0);
    });
  });
});

describe('getTaxonomyLines (D-009)', () => {
  it('2025: PNRR under 43.02.49 and FEADR under 45.02.53 matched with their notes; 37.02.01 uncategorized', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      await publishRaw(tx, 'cheltuieli2025.xlsx', 'expense', 2025);
      await publishRaw(tx, 'venituri2025.xlsx', 'revenue', 2025);
      const lines = (await getTaxonomyLines(tx)).filter((l) => l.an === 2025);
      const at = (cod: string) => lines.find((l) => l.cod === cod);
      expect(at('43.02.49.01')).toMatchObject({ axa: 'venituri', prefix: '43.02.49', categorie: 'Fonduri Europene' });
      expect(at('43.02.49.01')!.note).toContain('43.02.49');
      expect(at('45.02.53.01')).toMatchObject({ prefix: '45.02.53', categorie: 'Fonduri Europene' });
      expect(at('37.02.01')).toMatchObject({ prefix: null, categorie: null, realizat: 800000n });
      expect(lines.find((l) => l.axa === 'cheltuieli' && l.cod.startsWith('70.02.05'))!.prefix).toBe('70.02.05');
      // Summary rows are not lines.
      expect(lines.some((l) => l.cod === '37.02')).toBe(false);
    });
  });
});

describe('readPublishedOriginal (D-016, D-026)', () => {
  it('finds a file stored by an /admin upload (step 1) for a batch imported by db:import, by its sha256', async () => {
    await inRollback(async (tx) => {
      const data = raw('cheltuieli2025.xlsx');
      // Live: the batch came from db:import (nothing stored); the re-upload stores the original.
      await publishRaw(tx, 'cheltuieli2025.xlsx', 'expense', 2025);
      expect(await readPublishedOriginal(tx, storage, 2025, 'expense')).toBeNull();
      await storeUpload(storage, data, 'xlsx');
      const file = await readPublishedOriginal(tx, storage, 2025, 'expense');
      expect(file).toMatchObject({ filename: 'cheltuieli2025.xlsx', contentType: CONTENT_TYPE.xlsx });
      expect(sha(file!.data)).toBe(sha(data));
    });
  });

  it('never serves an unpublished batch, even when its file is stored', async () => {
    await inRollback(async (tx) => {
      const data = raw('venituri2022.xlsx');
      await storage.put(originalFileKey(sha(data), 'xlsx'), data, CONTENT_TYPE.xlsx);
      await importBudgetFile(tx, { data, filename: 'venituri2022.xlsx', format: 'xlsx', fiscalYear: 2022, layout: REVENUE_LAYOUT });
      await tx.update(importBatches).set({ status: 'reconciled', publishedAt: null }).where(and(eq(importBatches.kind, 'revenue'), eq(importBatches.fiscalYear, 2022)));
      expect(await readPublishedOriginal(tx, storage, 2022, 'revenue')).toBeNull();
    });
  });

  it('a published CSV upload is served as its original CSV', async () => {
    await inRollback(async (tx) => {
      const csv = new TextEncoder().encode('test');
      const hash = sha(csv);
      await storage.put(originalFileKey(hash, 'csv'), csv, CONTENT_TYPE.csv);
      await tx.insert(importBatches).values({
        kind: 'revenue',
        fiscalYear: 2991,
        sourceFilename: 'venituri ăîș.csv',
        sourceSha256: hash,
        columnLayout: REVENUE_LAYOUT,
        status: 'published',
        reconciliationStatus: 'exact_match',
        reconciledAt: new Date(),
        publishedAt: new Date(),
      });
      const file = await readPublishedOriginal(tx, storage, 2991, 'revenue');
      expect(file).toMatchObject({ filename: 'venituri ăîș.csv', contentType: CONTENT_TYPE.csv });
      expect(new TextDecoder().decode(file!.data)).toBe('test');
    });
  });
});

describe('importOriginal (npm run db:import, D-026)', () => {
  it('stores the file by its sha256 and never creates a second batch for a file already imported', async () => {
    await inRollback(async (tx) => {
      const input = { data: raw('venituri2024.xlsx'), filename: 'venituri2024.xlsx', format: 'xlsx' as const, fiscalYear: 2024, layout: REVENUE_LAYOUT };
      const count = async () =>
        (await tx.select({ n: sql<number>`count(*)::int` }).from(importBatches).where(eq(importBatches.sourceSha256, sha(input.data))))[0]!.n;
      const first = await importOriginal(tx, storage, input);
      const before = await count();
      const second = await importOriginal(tx, storage, { ...input, data: raw('venituri2024.xlsx') });
      expect(second).toEqual({ imported: false, reason: 'already_imported', importId: first.importId });
      expect(await count()).toBe(before);
      expect(sha((await storage.get(originalFileKey(sha(input.data), 'xlsx')))!)).toBe(sha(input.data));
    });
  });
});
