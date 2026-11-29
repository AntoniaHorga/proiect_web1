import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

/** `max` limits the pool; the web server keeps it small (Neon pooled connections, D-015). */
export function createDb(connectionString: string, options: { max?: number } = {}) {
  const pool = new pg.Pool({ connectionString, ...options });
  return { db: drizzle(pool, { schema }), pool };
}

export type Db = ReturnType<typeof createDb>['db'];
/** A transaction handle; nested `transaction()` calls on it become savepoints. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
