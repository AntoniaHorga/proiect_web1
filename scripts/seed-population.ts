// npm run db:seed-population — the Census 2021 population for 2022, 2024, 2025 (D-020).
// Fills only an empty population; never overwrites one.
import { createDb } from '../src/db/client';
import { loadEnv, requireEnv } from '../src/db/env';
import { seedPopulation } from '../src/db/population';

loadEnv();
const { db, pool } = createDb(requireEnv('DATABASE_URL'));
try {
  const { filled } = await seedPopulation(db);
  console.log(filled.length > 0 ? `population 4529 written for ${filled.join(', ')}` : 'population: nothing to fill');
} finally {
  await pool.end();
}
