import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { budgetCategories, budgetTaxonomyMapping } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { seedAdmin } from '../../src/lib/auth/users';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { connectE2eDb, E2E_ADMIN, RAW_FILES } from './fixtures';

/** Returns a teardown that removes the taxonomy again, only when this setup was the one to seed it. */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const { db, pool } = connectE2eDb();
  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
    await seedAdmin(db, E2E_ADMIN);
    const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(budgetCategories)) as [{ n: number }];
    const seeded = n === 0;
    if (seeded) await seedTaxonomy(db);
    // The 3 real years for DS-001 / DS-004; the teardown deletes exactly these batches.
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
      if (!seeded) return;
      const cleanup = connectE2eDb();
      try {
        // No foreign key points to the taxonomy (lines are matched at query time, D-009).
        await cleanup.db.delete(budgetTaxonomyMapping);
        await cleanup.db.delete(budgetCategories);
      } finally {
        await cleanup.pool.end();
      }
    };
  } finally {
    await pool.end();
  }
}
