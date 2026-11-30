'use client';
// DS-002 treemap (D-002: Apache ECharts). One level only: a click selects a tile (the panel shows
// it); ECharts' own zoom is off, so every view stays in the URL (PATTERN-004). The amount is drawn
// at the bottom of each tile from the layout ECharts computed; tiles too small for a label keep
// the tooltip (name, amount, execution rate).
import { TreemapChart } from 'echarts/charts';
import { GraphicComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';

echarts.use([TreemapChart, TooltipComponent, GraphicComponent, CanvasRenderer]);

export interface TreemapTile {
  id: string;
  eticheta: string;
  denumire: string;
  /** Payments in bani (> 0); the area. */
  valoare: number;
  suma: string;
  /** The amount alone, for tiles too narrow for the share. */
  sumaScurta: string;
  detaliu: string;
  fill: string;
  text: string;
}

/** Tiles smaller than this show no label (the tooltip still works). */
const MIN_LABEL = { width: 96, height: 64 };
const PAD = 12;

type Layout = { x: number; y: number; width: number; height: number };

type TreeNode = { dataIndex: number; getLayout(): Layout };
/**
 * The layout ECharts gave each tile, by tile index (internal API; without it the amount follows the
 * name). The tree's data index counts the root first, so tile i is data index i + 1.
 */
function tileLayouts(chart: echarts.ECharts): Layout[] | null {
  try {
    const model = (chart as unknown as { getModel(): { getSeriesByIndex(i: number): { getData(): { tree: { root: { children: TreeNode[] } } } } } }).getModel();
    const layouts: Layout[] = [];
    for (const n of model.getSeriesByIndex(0).getData().tree.root.children) layouts[n.dataIndex - 1] = n.getLayout();
    return layouts;
  } catch {
    return null;
  }
}

type Item = { tile: TreemapTile };
/** Rich-text labels use {style|text}: braces and bars in a name would break them. */
const plain = (text: string) => text.replace(/[{}|]/g, ' ');

export function Treemap({
  tiles,
  selected,
  onSelect,
  colors,
  label,
}: {
  tiles: TreemapTile[];
  selected: string;
  onSelect: (id: string) => void;
  colors: { surface: string; fg: string; border: string; gold: string };
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const draw = useRef<() => void>(() => {});
  const select = useRef(onSelect);
  select.current = onSelect;

  draw.current = () => {
    const el = box.current;
    if (!el || el.offsetWidth === 0) return; // hidden below 700 px: the stacked tiles are shown instead
    if (!chart.current) {
      chart.current = echarts.init(el, null, { renderer: 'canvas' });
      chart.current.on('click', (p) => {
        const id = (p.data as { id?: string } | undefined)?.id;
        if (id) select.current(id);
      });
    }
    const c = chart.current;
    const big = (l: Layout | undefined) => !l || (l.width >= MIN_LABEL.width && l.height >= MIN_LABEL.height);
    const option = (layouts: Layout[] | null): echarts.EChartsCoreOption => ({
      animationDurationUpdate: 400,
      tooltip: {
        confine: true,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        textStyle: { color: colors.fg },
        formatter: (p: { data?: Item }) => {
          const t = p.data?.tile;
          return t ? `<strong>${echarts.format.encodeHTML(t.denumire)}</strong><br/>${t.suma} · ${t.detaliu}` : '';
        },
      },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          height: '100%',
          itemStyle: { gapWidth: 4, borderColor: colors.border, borderWidth: 0, borderRadius: 4 },
          label: {
            position: 'insideTopLeft',
            padding: PAD,
            overflow: 'truncate',
            formatter: (p: { data?: Item }) => {
              const t = p.data?.tile;
              return t ? `{tag|${plain(t.eticheta)}}\n{name|${plain(t.denumire)}}${layouts ? '' : `\n{value|${plain(t.suma)}}`}` : '';
            },
            rich: {
              tag: { fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 11, fontWeight: 600, lineHeight: 16 },
              name: { fontSize: 14, fontWeight: 700, lineHeight: 18 },
              value: { fontSize: 14, fontWeight: 800, lineHeight: 20 },
            },
          },
          data: tiles.map((t, i) => ({
            id: t.id,
            name: t.denumire,
            value: t.valoare,
            tile: t,
            itemStyle: {
              color: t.fill,
              borderColor: t.id === selected ? colors.gold : t.fill,
              borderWidth: t.id === selected ? 3 : 0,
            },
            label: { show: big(layouts?.[i]), color: t.text },
          })),
        },
      ],
      graphic: layouts
        ? tiles.map((t, i) => {
            const l = layouts[i];
            return {
              type: 'text',
              z: 100, // above the treemap (series z 2)
              silent: true,
              invisible: !l || !big(l),
              left: l ? l.x + PAD : 0,
              top: l ? l.y + l.height - PAD - 20 : 0,
              style: {
                text: l && l.width < 200 ? t.sumaScurta : t.suma,
                fill: t.text,
                font: '800 14px Inter, system-ui, sans-serif',
                width: l ? Math.max(0, l.width - 2 * PAD) : 0,
                overflow: 'truncate',
              },
            };
          })
        : [],
    });
    c.setOption(option(null), { replaceMerge: ['series', 'graphic'] });
    const layouts = tileLayouts(c);
    if (layouts) c.setOption(option(layouts), { replaceMerge: ['series', 'graphic'] });
  };

  useEffect(() => {
    draw.current();
  });

  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => {
      chart.current?.resize();
      draw.current();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);

  return <div ref={box} role="img" aria-label={label} className="h-full w-full" />;
}
