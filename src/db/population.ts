// D-020: writes the Census 2021 population into locality_stats. It only fills a population
// that is empty: an existing population (e.g. annual INS data) and the CPI columns are kept.
import { sql } from 'drizzle-orm';
import { CENSUS_2021 } from '../lib/budget/population';
import type { Db, Tx } from './client';
import { localityStats } from './schema';

export async function seedPopulation(db: Db | Tx): Promise<{ filled: number[] }> {
  const rows = await db
    .insert(localityStats)
    .values(CENSUS_2021.years.map((year) => ({ year, population: CENSUS_2021.population, populationSource: CENSUS_2021.source })))
    .onConflictDoUpdate({
      target: localityStats.year,
      set: { population: sql`excluded.population`, populationSource: sql`excluded.population_source`, updatedAt: sql`now()` },
      setWhere: sql`${localityStats.population} IS NULL`,
    })
    .returning({ year: localityStats.year });
  return { filled: rows.map((r) => r.year).sort((a, b) => a - b) };
}
