import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { seedAdmin } from '../../src/lib/auth/users';
import { installBudgetFixture } from './budget-fixture';
import { connectE2eDb, E2E_ADMIN } from './fixtures';

/** The returned function runs after the suite and restores the budget data (budget-fixture.ts). */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const { db, pool } = connectE2eDb();
  let restore: Awaited<ReturnType<typeof installBudgetFixture>>;
  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
    await seedAdmin(db, E2E_ADMIN);
    restore = await installBudgetFixture(db);
  } finally {
    await pool.end();
  }
  return async () => {
    const cleanup = connectE2eDb();
    try {
      await restore(cleanup.db);
    } finally {
      await cleanup.pool.end();
    }
  };
}
