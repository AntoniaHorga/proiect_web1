import { readFileSync } from 'node:fs';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { seedAdmin } from '../../src/lib/auth/users';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { connectE2eDb, E2E_ADMIN, RAW_FILES } from './fixtures';

export default async function globalSetup() {
  const { db, pool } = connectE2eDb();
  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
    await seedAdmin(db, E2E_ADMIN);
    // The taxonomy is reference data (never overwritten) and stays after the run.
    await seedTaxonomy(db);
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
  } finally {
    await pool.end();
  }
}
