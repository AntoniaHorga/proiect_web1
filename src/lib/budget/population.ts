// D-020: the resident population of Comuna Șura Mare at Census 2021 (INS, table 1.5.2, as of
// 1 December 2021; DATA.md §1), used for every published year until annual INS data exists.
export const CENSUS_2021 = {
  population: 4529,
  /** Shown in full next to every per-capita value. */
  source: 'populația rezidentă la Recensământul 2021 (INS, tabelul 1.5.2)',
  years: [2022, 2024, 2025],
} as const satisfies { population: number; source: string; years: readonly number[] };
