import { eq, like } from 'drizzle-orm';
import { columnLayouts, importBatches, users } from '../../src/db/schema';
import { connectE2eDb, E2E_EMAIL_DOMAIN } from './fixtures';

// The budget batches and the taxonomy are restored by the function global-setup.ts returns.
export default async function globalTeardown() {
  const { db, pool } = connectE2eDb();
  try {
    // Only the rows this suite created; sessions go with them (on delete cascade).
    await db.delete(users).where(like(users.email, `%${E2E_EMAIL_DOMAIN}`));
    // admin-upload.spec.ts: the uploaded batches (fiscal year 2099, lines and checks cascade) and its layouts.
    await db.delete(importBatches).where(eq(importBatches.fiscalYear, 2099));
    await db.delete(columnLayouts).where(like(columnLayouts.name, 'E2E %'));
  } finally {
    await pool.end();
  }
}
