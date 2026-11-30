import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inArray, like } from 'drizzle-orm';
import { importBatches, users } from '../../src/db/schema';
import { connectE2eDb, E2E_EMAIL_DOMAIN, RAW_FILES } from './fixtures';

export default async function globalTeardown() {
  const { db, pool } = connectE2eDb();
  try {
    // Only the rows this suite created; sessions go with them (on delete cascade).
    await db.delete(users).where(like(users.email, `%${E2E_EMAIL_DOMAIN}`));
    // The batches of the real files, named by sha256; their lines and checks cascade.
    const hashes = RAW_FILES.map((f) => createHash('sha256').update(readFileSync(`data/raw/${f.filename}`)).digest('hex'));
    await db.delete(importBatches).where(inArray(importBatches.sourceSha256, hashes));
  } finally {
    await pool.end();
  }
}
