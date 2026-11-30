'use client';
// DS-004 charts from the approved mock (D-002: Apache ECharts): payments by domain over the
// published years, and the shares of Funcționare / Investiții per year (100% stacked). A missing year
// (2023) has no value: the line is dashed across it and the year is marked „lipsă”, nothing is
// estimated (SCOPE §2.1). Colours are DESIGN.md tokens read on the client, again when the theme
// changes (D-022). The tables below the charts are the accessible version.
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef, useState } from 'react';
import { tooltipValues } from '../../../lib/budget/comparison-charts';
import { readableTextColor } from '../../../lib/budget/contrast';
import { formatLei } from '../../../lib/money';
import { watchTheme } from '../../theme-toggle';

echarts.use([LineChart, BarChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

export interface ChartLine {
  cheie: string;
  denumire: string;
  /** CSS custom property of the series colour. */
  culoare: string;
  values: (number | null)[];
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const lei = (value: number) => formatLei(BigInt(Math.round(value * 100)));
const percent = (value: number) => `${value.toLocaleString('ro-RO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const short = (value: number) =>
  Math.abs(value) >= 1e6 ? `${(value / 1e6).toLocaleString('ro-RO', { maximumFractionDigits: 1 })} mil.` : value.toLocaleString('ro-RO');

type Chrome = { fg: string; muted: string; border: string; surface: string; white: string; colors: Record<string, string> };

function useChrome(vars: string[]): Chrome | null {
  const [chrome, setChrome] = useState<Chrome | null>(null);
  const key = vars.join(',');
  useEffect(() => {
    const read = () =>
      setChrome({
        fg: css('--fg-default'),
        muted: css('--fg-muted'),
        border: css('--border-default'),
        surface: css('--bg-surface'),
        white: css('--color-white'),
        colors: Object.fromEntries(key.split(',').map((v) => [v, css(v)])),
      });
    read();
    return watchTheme(read);
  }, [key]);
  return chrome;
}

function Chart({ label, option }: { label: string; option: echarts.EChartsCoreOption | null }) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    if (!el.current) return;
    chart.current = echarts.init(el.current, null, { renderer: 'canvas' });
    const observer = new ResizeObserver(() => chart.current?.resize());
    observer.observe(el.current);
    return () => {
      observer.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (option) chart.current?.setOption(option, { notMerge: true });
  }, [option]);
  return <div ref={el} role="img" aria-label={label} className="h-80 w-full sm:h-96" />;
}

const missingMark = (years: number[], missing: number[], color: string) => ({
  silent: true,
  symbol: 'none',
  lineStyle: { type: 'dashed' as const, color },
  label: { formatter: '{b}', color, fontSize: 11, fontWeight: 600 },
  data: missing.map((y) => ({ xAxis: years.indexOf(y), name: `${y} lipsă` })),
});

export function ComparisonCharts({
  years,
  missing,
  gaps,
  lines,
  shares,
  unitLabel,
}: {
  years: number[];
  missing: number[];
  gaps: [number, number][];
  lines: ChartLine[];
  shares: ChartLine[];
  unitLabel: string;
}) {
  const chrome = useChrome([...new Set([...lines, ...shares].map((s) => s.culoare))]);
  const categories = years.map(String);
  const axisText = chrome ? { color: chrome.muted, fontSize: 11 } : {};
  const splitLine = chrome ? { lineStyle: { color: chrome.border, type: 'dashed' as const } } : {};

  const lineOption: echarts.EChartsCoreOption | null = chrome && {
    animationDuration: 400,
    textStyle: { color: chrome.fg },
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    legend: { show: false },
    tooltip: {
      trigger: 'axis',
      backgroundColor: chrome.surface,
      borderColor: chrome.border,
      textStyle: { color: chrome.fg, fontSize: 12 },
      formatter: (params: { seriesId: string; seriesName: string; value: unknown; marker: string; axisValue: string }[]) => {
        const year = params[0]?.axisValue ?? '';
        if (missing.includes(Number(year))) return `${year}: lipsește din arhiva publică`;
        const rows = tooltipValues(params.filter((p) => p.seriesId.startsWith('linie-')))
          .sort((a, b) => b.value - a.value)
          .map((p) => `${p.marker}${p.seriesName}: <b>${lei(p.value)}</b>`);
        return [`<b>${year}</b> · ${unitLabel}`, ...rows].join('<br/>');
      },
    },
    xAxis: { type: 'category', data: categories, boundaryGap: false, axisLabel: { ...axisText, fontSize: 12 }, axisLine: { lineStyle: { color: chrome.border } } },
    yAxis: { type: 'value', axisLabel: { ...axisText, formatter: short }, splitLine },
    series: [
      ...lines.map((s, i) => ({
        id: `linie-${s.cheie}`,
        name: s.denumire,
        type: 'line',
        data: s.values,
        connectNulls: false,
        symbolSize: 7,
        lineStyle: { width: 3 },
        color: chrome.colors[s.culoare],
        emphasis: { focus: 'series' },
        markLine: i === 0 ? missingMark(years, missing, chrome.muted) : undefined,
      })),
      // Across a missing year: a dashed segment between the published values around it, no point on it.
      ...lines.flatMap((s) =>
        gaps.map(([from, to]) => ({
          id: `punte-${s.cheie}-${from}`,
          name: s.denumire,
          type: 'line',
          data: s.values.map((v, i) => (i === from || i === to ? v : null)),
          connectNulls: true,
          showSymbol: false,
          silent: true,
          lineStyle: { width: 2, type: 'dashed', opacity: 0.75 },
          color: chrome.colors[s.culoare],
        })),
      ),
    ],
  };

  const barOption: echarts.EChartsCoreOption | null = chrome && {
    animationDuration: 400,
    textStyle: { color: chrome.fg },
    grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
    legend: { show: false },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: chrome.surface,
      borderColor: chrome.border,
      textStyle: { color: chrome.fg, fontSize: 12 },
      formatter: (params: { seriesName: string; value: unknown; marker: string; axisValue: string }[]) => {
        const year = params[0]?.axisValue ?? '';
        if (missing.includes(Number(year))) return `${year}: lipsește din arhiva publică`;
        return [`<b>${year}</b> · pondere în plăți`, ...tooltipValues(params).map((p) => `${p.marker}${p.seriesName}: <b>${percent(p.value)}</b>`)].join('<br/>');
      },
    },
    xAxis: { type: 'category', data: categories, axisLabel: { ...axisText, fontSize: 12 }, axisLine: { lineStyle: { color: chrome.border } } },
    yAxis: { type: 'value', min: 0, max: 100, interval: 25, axisLabel: { ...axisText, formatter: '{value}%' }, splitLine },
    series: shares.map((s, i) => {
      const fill = chrome.colors[s.culoare] ?? chrome.muted;
      return {
        id: `sectiune-${s.cheie}`,
        name: s.denumire,
        type: 'bar',
        stack: 'total',
        barMaxWidth: 72,
        data: s.values,
        color: fill,
        label: {
          show: true,
          color: readableTextColor(fill, chrome.white, chrome.fg),
          fontWeight: 700,
          fontSize: 12,
          formatter: ({ value }: { value: number | null }) => (value !== null && value >= 6 ? percent(value) : ''),
        },
        markLine: i === 0 ? missingMark(years, missing, chrome.muted) : undefined,
      };
    }),
  };

  const legend = (items: ChartLine[]) => (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
      {items.map((s) => (
        <li key={s.cheie} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: `var(${s.culoare})` }} />
          {s.denumire}
        </li>
      ))}
    </ul>
  );
  const missingText =
    missing.length > 0 ? `${missing.join(', ')} lipsește din arhiva publică: nu are valori, nu estimăm nimic.` : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <section className="min-w-0 rounded-lg border border-border-default bg-bg-surface p-4 shadow-sm sm:p-6">
        <p className="text-xs font-bold tracking-wide text-fg-muted uppercase">Evoluție pe domenii cetățenești</p>
        <h2 className="mb-1 text-lg font-bold">Plăți efectuate pe cele 7 domenii ({unitLabel})</h2>
        <p className="mb-3 text-sm text-fg-muted">Plățile pe fiecare domeniu în anii publicați. Treceți cursorul peste un an pentru valori.</p>
        <Chart label={`Plăți pe cele 7 domenii, ${unitLabel}, ${years.join(', ')}; valorile sunt în tabelul de mai jos`} option={lineOption} />
        {legend(lines)}
        <p className="mt-3 border-t border-border-subtle pt-3 text-xs text-fg-subtle">
          {missingText && `Linia punctată marchează anul lipsă. ${missingText} `}Necategorisit apare doar în tabel.
        </p>
      </section>
      <section className="min-w-0 rounded-lg border border-border-default bg-bg-surface p-4 shadow-sm sm:p-6">
        <p className="text-xs font-bold tracking-wide text-fg-muted uppercase">Structura plăților (100%)</p>
        <h2 className="mb-1 text-lg font-bold">Ponderea Funcționării și a Investițiilor în plățile anuale</h2>
        <p className="mb-3 text-sm text-fg-muted">Funcționare = titlurile 10, 20, 30, 40, 55, 57, 59, 81, 85 · Investiții = titlurile 56, 58, 60, 61, 71, 72.</p>
        <Chart label={`Ponderea Funcționare și Investiții în plăți, ${years.join(', ')}; valorile sunt în tabelul axei Funcționare / Investiții`} option={barOption} />
        {legend(shares)}
        {missingText && <p className="mt-3 border-t border-border-subtle pt-3 text-xs text-fg-subtle">{missingText}</p>}
      </section>
    </div>
  );
}
