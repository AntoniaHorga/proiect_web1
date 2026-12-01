// The 3 real years for DS-001 / DS-004 in the *_test database (PATTERN-007). The returned
// restore() leaves the database as it was: it deletes only the batches this fixture created,
// puts back the status of every batch of those kinds and years, and removes the taxonomy
// only when this fixture seeded it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../src/db/client';
import { importOriginal } from '../../src/db/upload';
import { publishBatch } from '../../src/db/publish';
import { budgetCategories, budgetTaxonomyMapping, importBatches } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { filesystemStorage } from '../../src/server/file-storage';
import { RAW_FILES } from './fixtures';

const sameKindAndYear = or(...RAW_FILES.map((f) => and(eq(importBatches.kind, f.kind), eq(importBatches.fiscalYear, f.year))));

/**
 * The originals go to uploads/ (the filesystem storage `next start` uses without Blob settings),
 * for the /audit downloads (D-026); they are content addresses, so they are left in place.
 */
const storage = filesystemStorage(join(process.cwd(), 'uploads'));

/** `restore(target)` may get another connection to the same database (the setup's pool is closed by then). */
export async function installBudgetFixture(db: Db | Tx): Promise<(target?: Db | Tx) => Promise<void>> {
  const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(budgetCategories)) as [{ n: number }];
  const seeded = n === 0;
  if (seeded) await seedTaxonomy(db);

  const before = await db
    .select({ id: importBatches.id, status: importBatches.status, publishedAt: importBatches.publishedAt })
    .from(importBatches)
    .where(sameKindAndYear);
  const created: number[] = [];
  for (const file of RAW_FILES) {
    const outcome = await importOriginal(db, storage, {
      data: readFileSync(`data/raw/${file.filename}`),
      filename: file.filename,
      format: 'xlsx',
      fiscalYear: file.year,
      layout: file.kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
    });
    if (outcome.imported) created.push(outcome.importId);
    const result = await publishBatch(db, outcome.importId, '');
    if (!result.published && result.reason !== 'not_reconciled') {
      throw new Error(`${file.filename}: not published (${result.reason})`);
    }
  }

  return async (target = db) => {
    // Lines and checks cascade.
    if (created.length > 0) await target.delete(importBatches).where(inArray(importBatches.id, created));
    // Unpublish first, then publish again: at most one published batch per kind and year.
    for (const b of before.filter((b) => b.status !== 'published')) {
      await target.update(importBatches).set({ status: b.status, publishedAt: b.publishedAt }).where(eq(importBatches.id, b.id));
    }
    for (const b of before.filter((b) => b.status === 'published')) {
      await target.update(importBatches).set({ status: b.status, publishedAt: b.publishedAt }).where(eq(importBatches.id, b.id));
    }
    if (seeded) {
      // No foreign key points to the taxonomy (lines are matched at query time, D-009).
      await target.delete(budgetTaxonomyMapping);
      await target.delete(budgetCategories);
    }
  };
}
