// Shared by the integration suites (PATTERN-003): a *_test database only, every test
// inside a transaction that is rolled back, refused statements checked by constraint name.
import { TransactionRollbackError } from 'drizzle-orm';
import { expect } from 'vitest';
import { createDb, type Tx } from '../../src/db/client';
import { loadEnv, requireEnv } from '../../src/db/env';

export function connectTestDb() {
  loadEnv();
  const url = requireEnv('TEST_DATABASE_URL');
  const dbName = new URL(url).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`TEST_DATABASE_URL must point to a database ending in _test, got "${dbName}"`);
  }
  const { db, pool } = createDb(url);

  /** Runs `fn` in a transaction and always rolls it back. */
  async function inRollback(fn: (tx: Tx) => Promise<void>): Promise<void> {
    try {
      await db.transaction(async (tx) => {
        await fn(tx);
        tx.rollback();
      });
    } catch (error) {
      if (!(error instanceof TransactionRollbackError)) throw error;
    }
  }

  return { db, pool, inRollback };
}

/** Expects the statement to be refused; a savepoint keeps the outer transaction usable. */
export async function expectRefused(tx: Tx, fn: (sp: Tx) => Promise<unknown>, constraint: string): Promise<void> {
  let error: unknown;
  try {
    await tx.transaction(async (sp) => {
      await fn(sp);
    });
  } catch (e) {
    error = e;
  }
  expect(error, `expected ${constraint} to refuse the statement`).toBeDefined();
  const cause = (error as { cause?: { constraint?: string } }).cause;
  expect(cause?.constraint ?? (error as { constraint?: string }).constraint).toBe(constraint);
}
