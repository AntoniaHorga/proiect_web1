// Taxonomy seed (D-009, SCOPE §2.2) on a real PostgreSQL 16. Every test rolls back.
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { budgetCategories, budgetTaxonomyMapping } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { CATEGORIES, MAPPINGS } from '../../src/lib/budget/taxonomy';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

const count = async (tx: Tx, table: typeof budgetCategories | typeof budgetTaxonomyMapping) =>
  (await tx.select({ n: sql<number>`count(*)::int` }).from(table))[0]!.n;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

describe('seedTaxonomy', () => {
  it('inserts every category and mapping once, and a second run inserts nothing', async () => {
    await inRollback(async (tx) => {
      const before = [await count(tx, budgetCategories), await count(tx, budgetTaxonomyMapping)];
      const first = await seedTaxonomy(tx);
      expect(first.categories + before[0]!).toBe(await count(tx, budgetCategories));
      expect(await count(tx, budgetCategories)).toBeGreaterThanOrEqual(CATEGORIES.length);
      expect(await count(tx, budgetTaxonomyMapping)).toBeGreaterThanOrEqual(MAPPINGS.length);
      const after = [await count(tx, budgetCategories), await count(tx, budgetTaxonomyMapping)];
      expect(await seedTaxonomy(tx)).toEqual({ categories: 0, mappings: 0 });
      expect([await count(tx, budgetCategories), await count(tx, budgetTaxonomyMapping)]).toEqual(after);
    });
  });

  it('links 43.02.49 to Fonduri Europene with its note', async () => {
    await inRollback(async (tx) => {
      await seedTaxonomy(tx);
      const [row] = await tx
        .select({ key: budgetCategories.key, note: budgetTaxonomyMapping.note })
        .from(budgetTaxonomyMapping)
        .innerJoin(budgetCategories, eq(budgetCategories.id, budgetTaxonomyMapping.categoryId))
        .where(eq(budgetTaxonomyMapping.codePrefix, '43.02.49'));
      expect(row?.key).toBe('fonduri_europene');
      expect(row?.note).toMatch(/PNRR/);
    });
  });
});
