// Review of PR #8, finding 3: the E2E budget fixture leaves the *_test database as it found it
// (PATTERN-007): it deletes only the batches it created and re-publishes what it replaced.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { budgetCategories, importBatches } from '../../src/db/schema';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { installBudgetFixture } from '../e2e/budget-fixture';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

const count = async (tx: Tx) =>
  (await tx.select({ n: sql<number>`count(*)::int` }).from(importBatches))[0]!.n;

describe('installBudgetFixture', () => {
  it('restores a batch it replaced and deletes only the batches it created', async () => {
    await inRollback(async (tx) => {
      // A published 2024 expense batch of the same file from an older parser version.
      const sha = createHash('sha256').update(readFileSync('data/raw/cheltuieli2024.xlsx')).digest('hex');
      const [old] = await tx
        .insert(importBatches)
        .values({
          kind: 'expense',
          fiscalYear: 2024,
          sourceFilename: 'cheltuieli2024.xlsx',
          sourceSha256: sha,
          parserVersion: 0,
          columnLayout: EXPENSE_LAYOUT,
          status: 'published',
          reconciliationStatus: 'exact_match',
          reconciledAt: new Date(),
          publishedAt: new Date('2026-01-01T00:00:00Z'),
        })
        .returning({ id: importBatches.id });
      const batchesBefore = await count(tx);
      const categoriesBefore = (await tx.select().from(budgetCategories)).length;

      const restore = await installBudgetFixture(tx);
      const during = (await tx.select().from(importBatches).where(eq(importBatches.id, old!.id)))[0]!;
      expect(during.status).toBe('reconciled');

      await restore();
      const after = (await tx.select().from(importBatches).where(eq(importBatches.id, old!.id)))[0];
      expect(after?.status).toBe('published');
      expect(after?.publishedAt?.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(await count(tx)).toBe(batchesBefore);
      expect((await tx.select().from(budgetCategories)).length).toBe(categoriesBefore);
    });
  });
});
