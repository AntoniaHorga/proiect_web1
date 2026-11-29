// Publication route (D-004, D-018, Q-009) on a real PostgreSQL 16. Every test rolls back.
import { and, eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { listBatchesWithChecks, publishBatch, readPublishForm } from '../../src/db/publish';
import { importBatches, reconciliationChecks } from '../../src/db/schema';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

// Year 1990 keeps the test batches apart from any real import in the test database.
let seq = 0;
async function addBatch(tx: Tx, overrides: Partial<typeof importBatches.$inferInsert> = {}) {
  seq += 1;
  const [row] = await tx
    .insert(importBatches)
    .values({
      kind: 'expense',
      fiscalYear: 1990,
      sourceFilename: 'test.xlsx',
      sourceSha256: String(seq).padStart(64, 'f'),
      columnLayout: EXPENSE_LAYOUT,
      status: 'reconciled',
      reconciliationStatus: 'exact_match',
      reconciledAt: new Date(),
      ...overrides,
    })
    .returning({ id: importBatches.id });
  return row!.id;
}
const statusOf = async (tx: Tx, id: number) =>
  (await tx.select().from(importBatches).where(eq(importBatches.id, id)))[0]!;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

describe('publishBatch', () => {
  it('publishes an exact match without a justification', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx);
      expect(await publishBatch(tx, id, '')).toEqual({ published: true });
      const row = await statusOf(tx, id);
      expect(row.status).toBe('published');
      expect(row.publishedAt).toBeInstanceOf(Date);
      expect(row.justification).toBeNull();
    });
  });

  it('refuses a discrepancy without a justification of at least 20 characters', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx, { reconciliationStatus: 'discrepancy_detected' });
      expect(await publishBatch(tx, id, `  ${'x'.repeat(19)}  `)).toEqual({ published: false, reason: 'justification_required' });
      expect((await statusOf(tx, id)).status).toBe('reconciled');
    });
  });

  it('publishes a discrepancy with a justification and stores it trimmed', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx, { reconciliationStatus: 'discrepancy_detected' });
      const text = 'Recuperări din anii precedenți, titlul 85.';
      expect(await publishBatch(tx, id, `  ${text}\n`)).toEqual({ published: true });
      expect(await statusOf(tx, id)).toMatchObject({ status: 'published', justification: text });
    });
  });

  it('refuses a justification longer than 2000 characters', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx, { reconciliationStatus: 'discrepancy_detected' });
      expect(await publishBatch(tx, id, 'x'.repeat(2001))).toEqual({ published: false, reason: 'justification_too_long' });
      expect(await publishBatch(tx, id, 'x'.repeat(2000))).toEqual({ published: true });
    });
  });

  it('moves the batch published before for the same kind and year back to reconciled', async () => {
    await inRollback(async (tx) => {
      const old = await addBatch(tx);
      await publishBatch(tx, old, '');
      const other = await addBatch(tx, { kind: 'revenue' });
      await publishBatch(tx, other, '');
      const fresh = await addBatch(tx);
      expect(await publishBatch(tx, fresh, '')).toEqual({ published: true, previousId: old });
      expect(await statusOf(tx, old)).toMatchObject({ status: 'reconciled', publishedAt: null });
      expect((await statusOf(tx, fresh)).status).toBe('published');
      expect((await statusOf(tx, other)).status).toBe('published');
    });
  });

  it('refuses a missing batch, an already published one and one that is not reconciled', async () => {
    await inRollback(async (tx) => {
      expect(await publishBatch(tx, 2_000_000_000, '')).toEqual({ published: false, reason: 'not_found' });
      const id = await addBatch(tx);
      await publishBatch(tx, id, '');
      expect(await publishBatch(tx, id, '')).toEqual({ published: false, reason: 'not_reconciled' });
      const uploaded = await addBatch(tx, { status: 'uploaded', reconciliationStatus: null, reconciledAt: null });
      expect(await publishBatch(tx, uploaded, '')).toEqual({ published: false, reason: 'not_reconciled' });
    });
  });
});

describe('readPublishForm (Q-009)', () => {
  it('reads only the batch id and the justification, never a reconciliation status', () => {
    const form = new FormData();
    form.set('importId', '42');
    form.set('justification', 'text');
    form.set('reconciliation_status', 'exact_match');
    form.set('reconciliationStatus', 'exact_match');
    expect(readPublishForm(form)).toEqual({ importId: 42, justification: 'text' });
  });

  it('refuses an id that is not a positive integer', () => {
    for (const value of ['', '0', '-1', '1.5', '1e3', '99999999999']) {
      const form = new FormData();
      form.set('importId', value);
      expect(readPublishForm(form)).toBeNull();
    }
  });

  it('cannot be tricked by a client-sent status: the database status decides', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx, { reconciliationStatus: 'discrepancy_detected' });
      const form = new FormData();
      form.set('importId', String(id));
      form.set('reconciliation_status', 'exact_match');
      const input = readPublishForm(form)!;
      expect(await publishBatch(tx, input.importId, input.justification)).toEqual({
        published: false,
        reason: 'justification_required',
      });
    });
  });
});

describe('listBatchesWithChecks', () => {
  it('returns each batch with its non-exact checks and their explanation', async () => {
    await inRollback(async (tx) => {
      const id = await addBatch(tx, { reconciliationStatus: 'discrepancy_detected' });
      const check = {
        importId: id,
        checkKind: 'parent_vs_children',
        block: 'functional',
        sourceRow: 7,
        amountColumn: 'plati_efectuate',
        reportedBani: 90000n,
        computedBani: 85000n,
        differenceBani: 5000n,
      };
      await tx.insert(reconciliationChecks).values([
        { ...check, code: '51.02.01', status: 'discrepancy_detected', possibleExplanation: 'missing_subchapter' },
        { ...check, code: '51.02', reportedBani: 1n, computedBani: 1n, differenceBani: 0n, status: 'exact_match' },
      ]);
      const batch = (await listBatchesWithChecks(tx)).find((b) => b.id === id)!;
      expect(batch).toMatchObject({ kind: 'expense', fiscalYear: 1990, checkCount: 2 });
      expect(batch.differences).toEqual([
        expect.objectContaining({ code: '51.02.01', differenceBani: 5000n, possibleExplanation: 'missing_subchapter' }),
      ]);
      expect(await tx.select().from(importBatches).where(and(eq(importBatches.id, id)))).toHaveLength(1);
    });
  });
});
