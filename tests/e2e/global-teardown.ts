import { like } from 'drizzle-orm';
import { users } from '../../src/db/schema';
import { connectE2eDb, E2E_EMAIL_DOMAIN } from './fixtures';

export default async function globalTeardown() {
  const { db, pool } = connectE2eDb();
  try {
    // Only the rows this suite created; sessions go with them (on delete cascade).
    await db.delete(users).where(like(users.email, `%${E2E_EMAIL_DOMAIN}`));
  } finally {
    await pool.end();
  }
}
