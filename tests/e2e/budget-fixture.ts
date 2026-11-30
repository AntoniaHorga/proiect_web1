// The 3 real years for DS-001 / DS-004 in the *_test database (PATTERN-007).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inArray, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../src/db/client';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { budgetCategories, budgetTaxonomyMapping, importBatches } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { RAW_FILES } from './fixtures';

export async function installBudgetFixture(db: Db | Tx): Promise<() => Promise<void>> {
  const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(budgetCategories)) as [{ n: number }];
  const seeded = n === 0;
  if (seeded) await seedTaxonomy(db);
  for (const file of RAW_FILES) {
    const outcome = await importBudgetFile(db, {
      data: readFileSync(`data/raw/${file.filename}`),
      filename: file.filename,
      format: 'xlsx',
      fiscalYear: file.year,
      layout: file.kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT,
    });
    const result = await publishBatch(db, outcome.importId, '');
    if (!result.published && result.reason !== 'not_reconciled') {
      throw new Error(`${file.filename}: not published (${result.reason})`);
    }
  }
  return async () => {
    const hashes = RAW_FILES.map((f) => createHash('sha256').update(readFileSync(`data/raw/${f.filename}`)).digest('hex'));
    await db.delete(importBatches).where(inArray(importBatches.sourceSha256, hashes));
    if (seeded) {
      await db.delete(budgetTaxonomyMapping);
      await db.delete(budgetCategories);
    }
  };
}
