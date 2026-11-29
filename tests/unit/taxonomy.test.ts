// Taxonomy matching (D-009, D-018, SCOPE §2.2), including the real moved-chapter cases
// FEADR and PNRR read from the official revenue files.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { parseBudgetFile } from '../../src/lib/budget/parse';
import { CATEGORIES, MAPPINGS, matchCategory, NECATEGORISIT, type Mapping } from '../../src/lib/budget/taxonomy';

const revenueCodes = (year: number): Set<string> => {
  const data = readFileSync(new URL(`../../data/raw/venituri${year}.xlsx`, import.meta.url));
  return new Set(parseBudgetFile(data, 'xlsx', REVENUE_LAYOUT).lines.map((l) => l.functionalCode ?? ''));
};
const codes2024 = revenueCodes(2024);
const codes2025 = revenueCodes(2025);

const source = (code: string, year: number) => matchCategory(MAPPINGS, 'revenue_source', code, year);

describe('seed data', () => {
  it('has 2 sections, 7 domains and 3 revenue sources', () => {
    const count = (axis: string) => CATEGORIES.filter((c) => c.axis === axis).length;
    expect([count('section'), count('domain'), count('revenue_source')]).toEqual([2, 7, 3]);
  });
  it('points every mapping to a category of its own axis', () => {
    for (const m of MAPPINGS) expect(CATEGORIES.some((c) => c.axis === m.axis && c.key === m.category)).toBe(true);
  });
});

describe('moved chapters: FEADR (SCOPE §2.2)', () => {
  it('reports FEADR under 48.02.04 in 2024 and also under 45.02.53 in 2025', () => {
    expect(codes2024.has('48.02.04')).toBe(true);
    expect(codes2024.has('45.02.53')).toBe(false);
    expect(codes2025.has('48.02.04')).toBe(true);
    expect(codes2025.has('45.02.53')).toBe(true);
  });
  it('maps both to Fonduri Europene, with the note on 45.02.53', () => {
    expect(source('48.02.04.02', 2024)).toEqual({ category: 'fonduri_europene', note: null });
    expect(source('48.02.04.01', 2025).category).toBe('fonduri_europene');
    const moved = source('45.02.53.01', 2025);
    expect(moved.category).toBe('fonduri_europene');
    expect(moved.note).toMatch(/2025.*45\.02\.53.*48\.02\.04/);
  });
});

describe('moved chapters: PNRR (SCOPE §2.2)', () => {
  it('reports PNRR under 42.02.88 in 2024 and also under 43.02.49 in 2025', () => {
    expect(codes2024.has('42.02.88')).toBe(true);
    expect(codes2024.has('43.02.49')).toBe(false);
    expect(codes2025.has('42.02.88')).toBe(true);
    expect(codes2025.has('43.02.49')).toBe(true);
  });
  it('maps 42.02.88, 42.02.89 and 43.02.49 to Fonduri Europene, with the PNRR note', () => {
    for (const [code, year] of [['42.02.88.01', 2024], ['42.02.89.03', 2024], ['42.02.88.03', 2025]] as const) {
      const m = source(code, year);
      expect(m.category).toBe('fonduri_europene');
      expect(m.note).toMatch(/PNRR/);
    }
    const moved = source('43.02.49.01', 2025);
    expect(moved.category).toBe('fonduri_europene');
    expect(moved.note).toMatch(/2025.*43\.02\.49.*42\.02\.88/);
  });
  it('keeps the rest of 42.02 and 43.02 under the state budget', () => {
    expect(source('42.02.21', 2024).category).toBe('buget_de_stat');
    expect(source('43.02', 2025).category).toBe('buget_de_stat');
  });
});

describe('revenue exceptions (D-018)', () => {
  it('maps 11.02 to the state budget and 39.02 to local taxes', () => {
    expect(source('11.02.02', 2024).category).toBe('buget_de_stat');
    expect(source('39.02.07', 2022).category).toBe('taxe_locale');
    expect(source('16.02.02', 2022).category).toBe('taxe_locale');
  });
  it('leaves 37.02 uncategorised', () => {
    expect(source('37.02.03', 2025)).toEqual({ category: NECATEGORISIT, note: null });
  });
});

describe('matchCategory (D-009)', () => {
  it('lets the longest prefix win: 70.02.05 is water, the rest of 70.02 is lighting', () => {
    expect(matchCategory(MAPPINGS, 'domain', '70.02.05.01', 2025).category).toBe('apa_canalizare_mediu');
    expect(matchCategory(MAPPINGS, 'domain', '70.02.06', 2025).category).toBe('iluminat_dezvoltare');
  });
  it('matches whole code segments only', () => {
    expect(matchCategory([{ axis: 'domain', codePrefix: '70.02', category: 'x', validFromYear: null, validToYear: null, note: null }], 'domain', '70.020', 2025).category).toBe(NECATEGORISIT);
  });
  it('maps economic titles to the two sections', () => {
    expect(matchCategory(MAPPINGS, 'section', '20', 2022).category).toBe('functionare');
    expect(matchCategory(MAPPINGS, 'section', '71', 2022).category).toBe('investitii');
    expect(matchCategory(MAPPINGS, 'section', '84', 2022).category).toBe(NECATEGORISIT);
  });
  it('respects the year range of a mapping (NULL = open-ended)', () => {
    const rows: Mapping[] = [
      { axis: 'domain', codePrefix: '84.02', category: 'old', validFromYear: null, validToYear: 2023, note: null },
      { axis: 'domain', codePrefix: '84.02', category: 'new', validFromYear: 2024, validToYear: null, note: 'din 2024' },
    ];
    expect(matchCategory(rows, 'domain', '84.02.03', 2022)).toEqual({ category: 'old', note: null });
    expect(matchCategory(rows, 'domain', '84.02.03', 2025)).toEqual({ category: 'new', note: 'din 2024' });
    expect(matchCategory(rows, 'section', '84.02.03', 2025).category).toBe(NECATEGORISIT);
  });
});
