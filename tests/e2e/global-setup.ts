import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { seedAdmin } from '../../src/lib/auth/users';
import { connectE2eDb, E2E_ADMIN } from './fixtures';

export default async function globalSetup() {
  const { db, pool } = connectE2eDb();
  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
    await seedAdmin(db, E2E_ADMIN);
  } finally {
    await pool.end();
  }
}
