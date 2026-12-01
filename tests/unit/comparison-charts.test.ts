// DS-004 charts (plan "Polish after the live check"): the data drawn comes from getComparison as
// it is; a year with no published data (2023) stays empty, never estimated (SCOPE §2.1).
import { describe, expect, it } from 'vitest';
import type { Comparison, YearValue } from '../../src/db/budget-queries';
import { chartYears, domainLines, linesTooltip, sectionShares, sharesTooltip, tooltipValues } from '../../src/lib/budget/comparison-charts';

const v = (an: number, realizat: bigint, pondere: number | null = null): YearValue => ({
  an, aprobat: 0n, realizat, rataExecutie: null, pondere, variatie: null, fataDeAn: null, note: [],
});
const comparison = (axa: Comparison['axa'], randuri: Comparison['randuri']): Comparison => ({
  axa, unitate: 'lei', ani: [2022, 2024, 2025], totaluri: [], randuri,
});

describe('chartYears', () => {
  it('lists every year from the first to the last published one and marks the missing ones', () => {
    expect(chartYears([2022, 2024, 2025])).toEqual({ years: [2022, 2023, 2024, 2025], missing: [2023], gaps: [[0, 2]] });
    expect(chartYears([2025])).toEqual({ years: [2025], missing: [], gaps: [] });
    expect(chartYears([])).toEqual({ years: [], missing: [], gaps: [] });
  });
});

describe('domainLines', () => {
  it('gives lei per year, null for 2023, and leaves Necategorisit out', () => {
    const lines = domainLines(
      comparison('domeniu', [
        { cheie: 'educatie_cultura', denumire: 'Educație și Cultură', ani: [v(2022, 150000n), v(2024, 0n), v(2025, 1234567n)] },
        { cheie: 'necategorisit', denumire: 'Necategorisit', ani: [v(2022, 100n), v(2024, 100n), v(2025, 100n)] },
      ]),
    );
    expect(lines).toEqual([{ cheie: 'educatie_cultura', denumire: 'Educație și Cultură', values: [1500, null, 0, 12345.67] }]);
  });
});

describe('sectionShares', () => {
  it('uses the share computed in SQL (basis points → percent), null for 2023; Necategorisit only when it has a share', () => {
    const shares = sectionShares(
      comparison('sectiune', [
        { cheie: 'functionare', denumire: 'Funcționare', ani: [v(2022, 1n, 4390), v(2024, 1n, 3990), v(2025, 1n, 5350)] },
        { cheie: 'investitii', denumire: 'Investiții', ani: [v(2022, 1n, 5610), v(2024, 1n, 6010), v(2025, 1n, 4650)] },
        { cheie: 'necategorisit', denumire: 'Necategorisit', ani: [v(2022, 0n, 0), v(2024, 0n, 0), v(2025, 0n, null)] },
      ]),
    );
    expect(shares).toEqual([
      { cheie: 'functionare', denumire: 'Funcționare', values: [43.9, null, 39.9, 53.5] },
      { cheie: 'investitii', denumire: 'Investiții', values: [56.1, null, 60.1, 46.5] },
    ]);
  });
});

describe('tooltipValues (review of PR #12)', () => {
  it('keeps only finite numbers: ECharts may pass null, undefined or NaN for an empty point', () => {
    const p = (seriesId: string, value: unknown) => ({ seriesId, seriesName: seriesId, marker: '', axisValue: '2022', value });
    const kept = tooltipValues([p('linie-a', 10), p('linie-b', undefined), p('linie-c', Number.NaN), p('linie-d', null), p('linie-e', '-'), p('linie-f', 0)]);
    expect(kept.map((x) => [x.seriesId, x.value])).toEqual([['linie-a', 10], ['linie-f', 0]]);
  });
});

describe('tooltips escape the series names (review #16)', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const p = (value: number) => ({ seriesId: 'linie-x', seriesName: evil, marker: '<span class="m"></span>', axisValue: '2025', value });

  it('the payments-by-domain tooltip writes the name as text', () => {
    const html = linesTooltip([p(12.5)], { missing: [], unitLabel: 'lei nominali', format: (n) => String(n) });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('<span class="m"></span>');
  });

  it('the sections tooltip writes the name as text', () => {
    const html = sharesTooltip([p(40)], { missing: [], format: (n) => `${n}%` });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('a missing year still gives the „lipsește” text', () => {
    expect(linesTooltip([{ ...p(1), axisValue: '2023' }], { missing: [2023], unitLabel: 'lei', format: String })).toBe('2023: lipsește din arhiva publică');
  });
});
