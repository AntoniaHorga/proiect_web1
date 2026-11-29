// Seeds the common taxonomy (D-009) from src/lib/budget/taxonomy.ts. Safe to run again:
// existing rows are left unchanged (ON CONFLICT DO NOTHING on the unique keys).
import { CATEGORIES, MAPPINGS } from '../lib/budget/taxonomy';
import type { Db, Tx } from './client';
import { budgetCategories, budgetTaxonomyMapping } from './schema';

export async function seedTaxonomy(db: Db | Tx): Promise<{ categories: number; mappings: number }> {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(budgetCategories)
      .values(CATEGORIES)
      .onConflictDoNothing({ target: [budgetCategories.axis, budgetCategories.key] })
      .returning({ id: budgetCategories.id });

    const all = await tx.select().from(budgetCategories);
    const idOf = new Map(all.map((c) => [`${c.axis}/${c.key}`, c.id]));
    const values = MAPPINGS.map((m) => {
      const categoryId = idOf.get(`${m.axis}/${m.category}`);
      if (categoryId === undefined) throw new Error(`no category ${m.axis}/${m.category}`);
      return {
        axis: m.axis,
        codePrefix: m.codePrefix,
        categoryId,
        validFromYear: m.validFromYear,
        validToYear: m.validToYear,
        note: m.note,
      };
    });
    // No target: the unique key is NULLS NOT DISTINCT on (axis, code_prefix, valid_from_year).
    const mapped = await tx
      .insert(budgetTaxonomyMapping)
      .values(values)
      .onConflictDoNothing()
      .returning({ id: budgetTaxonomyMapping.id });
    return { categories: inserted.length, mappings: mapped.length };
  });
}
