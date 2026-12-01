// DS-004 charts (D-002): the values drawn come from getComparison as they are. A year with no
// published data (2023) gets no value, never an estimate (SCOPE §2.1). Numbers are for drawing only;
// the amounts stay bigint everywhere else (D-007).
import { format } from 'echarts/core';
import type { Comparison } from '../../db/budget-queries';
import { BANI_PER_LEU } from '../money';
import { NECATEGORISIT } from './taxonomy';

export interface ChartYears {
  /** Every year from the first to the last published one. */
  years: number[];
  missing: number[];
  /** [from, to] indexes in `years` of the published years around each missing run. */
  gaps: [number, number][];
}

export function chartYears(published: number[]): ChartYears {
  if (published.length === 0) return { years: [], missing: [], gaps: [] };
  const years: number[] = [];
  for (let y = published[0]!; y <= published.at(-1)!; y += 1) years.push(y);
  const missing = years.filter((y) => !published.includes(y));
  const gaps: [number, number][] = [];
  for (let i = 1; i < published.length; i += 1) {
    if (published[i]! - published[i - 1]! > 1) gaps.push([years.indexOf(published[i - 1]!), years.indexOf(published[i]!)]);
  }
  return { years, missing, gaps };
}

export interface ChartSeries {
  cheie: string;
  denumire: string;
  /** One value per year of chartYears; null for a missing year. */
  values: (number | null)[];
}

const byYear = (c: Comparison, value: (v: Comparison['randuri'][number]['ani'][number]) => number | null) => {
  const { years } = chartYears(c.ani);
  return (r: Comparison['randuri'][number]): ChartSeries => ({
    cheie: r.cheie,
    denumire: r.denumire,
    values: years.map((y) => {
      const v = r.ani.find((a) => a.an === y);
      return v ? value(v) : null;
    }),
  });
};

/** Payments in lei per domain (the 7 domains; Necategorisit stays in the table). */
export function domainLines(c: Comparison): ChartSeries[] {
  return c.randuri
    .filter((r) => r.cheie !== NECATEGORISIT)
    .map(byYear(c, (v) => Number(v.realizat / BANI_PER_LEU) + Number(v.realizat % BANI_PER_LEU) / 100));
}

/** The share of each section in the year's payments, in percent (SQL basis points / 100). Necategorisit only when it has a share. */
export function sectionShares(c: Comparison): ChartSeries[] {
  return c.randuri
    .map(byYear(c, (v) => (v.pondere === null ? null : v.pondere / 100)))
    .filter((s) => s.cheie !== NECATEGORISIT || s.values.some((x) => x !== null && x > 0));
}

/** The points a tooltip lists: ECharts passes null, undefined, NaN or "-" for an empty point (review of PR #12). */
export function tooltipValues<T extends { value: unknown }>(params: T[]): (T & { value: number })[] {
  return params.filter((p): p is T & { value: number } => typeof p.value === 'number' && Number.isFinite(p.value));
}

/** One point of an axis tooltip, as ECharts passes it; `marker` is ECharts' own coloured dot. */
export interface TooltipPoint {
  seriesId?: string;
  seriesName: string;
  value: unknown;
  marker: string;
  axisValue: string;
}

/** Review #16: a series name is a category label from the database, written as text, never as HTML. */
const row = (p: TooltipPoint & { value: number }, value: string) => `${p.marker}${format.encodeHTML(p.seriesName)}: <b>${value}</b>`;

/** Payments by domain (DS-004): the lines only (not the dashed bridges), largest first. */
export function linesTooltip(params: TooltipPoint[], o: { missing: number[]; unitLabel: string; format: (value: number) => string }): string {
  const year = params[0]?.axisValue ?? '';
  if (o.missing.includes(Number(year))) return `${year}: lipsește din arhiva publică`;
  const rows = tooltipValues(params.filter((p) => p.seriesId?.startsWith('linie-')))
    .sort((a, b) => b.value - a.value)
    .map((p) => row(p, o.format(p.value)));
  return [`<b>${year}</b> · ${o.unitLabel}`, ...rows].join('<br/>');
}

/** Funcționare / Investiții shares (DS-004). */
export function sharesTooltip(params: TooltipPoint[], o: { missing: number[]; format: (value: number) => string }): string {
  const year = params[0]?.axisValue ?? '';
  if (o.missing.includes(Number(year))) return `${year}: lipsește din arhiva publică`;
  return [`<b>${year}</b> · pondere în plăți`, ...tooltipValues(params).map((p) => row(p, o.format(p.value)))].join('<br/>');
}
