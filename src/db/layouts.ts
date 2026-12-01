// D-024: column layouts saved by name for the mapping assistant; a name is never reused or overwritten.
import { asc } from 'drizzle-orm';
import { validateLayout, type ColumnLayout } from '../lib/budget/layout';
import type { Db, Tx } from './client';
import { columnLayouts } from './schema';

export interface SavedLayout {
  id: number;
  name: string;
  layout: ColumnLayout;
}

export async function listLayouts(db: Db | Tx): Promise<SavedLayout[]> {
  return db.select({ id: columnLayouts.id, name: columnLayouts.name, layout: columnLayouts.layout }).from(columnLayouts).orderBy(asc(columnLayouts.name));
}

/** Throws LayoutError for an invalid layout; a name already used is refused, never overwritten. */
export async function saveLayout(
  db: Db | Tx,
  name: string,
  layout: ColumnLayout,
): Promise<{ saved: true; id: number } | { saved: false; reason: 'name_taken' }> {
  validateLayout(layout);
  const [row] = await db
    .insert(columnLayouts)
    .values({ name, layout })
    .onConflictDoNothing({ target: columnLayouts.name })
    .returning({ id: columnLayouts.id });
  return row ? { saved: true, id: row.id } : { saved: false, reason: 'name_taken' };
}
