// D-020: the Census 2021 population for every published year; fills only an empty population.
import { inArray } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { seedPopulation } from '../../src/db/population';
import { localityStats } from '../../src/db/schema';
import { CENSUS_2021 } from '../../src/lib/budget/population';
import { connectTestDb } from './helpers';

const { db, pool, inRollback } = connectTestDb();

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});

afterAll(async () => {
  await pool.end();
});

const rows = async (tx: Tx) =>
  Object.fromEntries(
    (await tx.select().from(localityStats).where(inArray(localityStats.year, CENSUS_2021.years))).map((r) => [r.year, r]),
  );

describe('seedPopulation (D-020)', () => {
  it('has the value of the INS file and the visible label', () => {
    expect(CENSUS_2021.population).toBe(4529);
    expect(CENSUS_2021.years).toEqual([2022, 2024, 2025]);
    expect(CENSUS_2021.source).toContain('populația rezidentă la Recensământul 2021');
  });

  it('fills every published year once; a second run changes nothing', async () => {
    await inRollback(async (tx) => {
      await tx.delete(localityStats).where(inArray(localityStats.year, CENSUS_2021.years));
      expect(await seedPopulation(tx)).toEqual({ filled: [2022, 2024, 2025] });
      const r = await rows(tx);
      for (const year of CENSUS_2021.years) {
        expect(r[year]).toMatchObject({ population: 4529, populationSource: CENSUS_2021.source, cpiIndex: null });
      }
      expect(await seedPopulation(tx)).toEqual({ filled: [] });
    });
  });

  it('keeps an existing CPI and never overwrites an existing population', async () => {
    await inRollback(async (tx) => {
      await tx.delete(localityStats).where(inArray(localityStats.year, CENSUS_2021.years));
      await tx.insert(localityStats).values([
        { year: 2024, cpiIndex: '105.600', cpiSource: 'INS IPC test' },
        { year: 2025, population: 4600, populationSource: 'INS anual test' },
      ]);
      expect(await seedPopulation(tx)).toEqual({ filled: [2022, 2024] });
      const r = await rows(tx);
      expect(r[2024]).toMatchObject({ population: 4529, cpiIndex: '105.600', cpiSource: 'INS IPC test' });
      expect(r[2025]).toMatchObject({ population: 4600, populationSource: 'INS anual test' });
    });
  });
});
