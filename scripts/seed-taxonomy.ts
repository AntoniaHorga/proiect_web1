// npm run db:seed-taxonomy — writes the categories and mappings of docs/SCOPE.md §2.2 (D-009).
// Existing rows are left unchanged, except that a mapping with no note gets the seed's note.
import { createDb } from '../src/db/client';
import { loadEnv, requireEnv } from '../src/db/env';
import { seedTaxonomy } from '../src/db/taxonomy';

loadEnv();
const { db, pool } = createDb(requireEnv('DATABASE_URL'));
try {
  const { categories, mappings } = await seedTaxonomy(db);
  console.log(`taxonomy: ${categories} categories and ${mappings} mappings added`);
} finally {
  await pool.end();
}
