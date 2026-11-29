// The database of the web server: one pool per server process, created on first use.
import { createDb, type Db } from '../db/client';
import { requireEnv } from '../db/env';

const cache = globalThis as unknown as { __webDb?: Db };

export function getDb(): Db {
  // Next.js loads .env itself; on Vercel DATABASE_URL is a project setting (D-015).
  cache.__webDb ??= createDb(requireEnv('DATABASE_URL'), { max: 3 }).db;
  return cache.__webDb;
}
