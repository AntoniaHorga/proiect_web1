'use client';
// DS-002: the treemap card and the details panel. A click on a tile selects it (the URL keeps it
// as `sel`, replaced without a new history entry); "Vezi detaliile" goes one level down and
// "← Înapoi un nivel" one level up, without moving the page (scroll kept). Below 700 px the tiles are stacked buttons, as in the mock.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { contrastRatio, readableTextColor } from '../../../lib/budget/contrast';
import { tileTextStyle } from '../../../lib/budget/tile-text';
import { formatBasisPoints, formatLei } from '../../../lib/money';
import { watchTheme } from '../../theme-toggle';
import { cardClass } from '../budget-ui';
import { Annotations, type AnnotationView } from './annotations';
import type { AnnotationNode } from '../../../lib/annotations';
import { Treemap } from './treemap';

export interface Tile {
  cheie: string;
  eticheta: string;
  denumire: string;
  /** CSS custom property of the tile colour (DESIGN.md tokens). */
  culoare: string;
  aprobat: bigint;
  realizat: bigint;
  rataExecutie: number | null;
  /** Share of the level, basis points. */
  pondere: number | null;
  ponderePlati: number | null;
  note: string[];
  descriere: string;
  /** "Vezi detaliile"; null when there is nothing below. */
  href: string | null;
  /** Nothing below but one detail line (the description names it). */
  linieUnica: boolean;
  /** D-025: the node annotations attach to, its approved annotations, the login link back to it. */
  nod: AnnotationNode;
  adnotari: AnnotationView[];
  loginHref: string;
}

const pct = (bp: number | null) => (bp === null ? '—' : formatBasisPoints(bp));
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Token values read from the page, again when the theme toggle changes the theme (D-022). */
function usePalette(vars: string[]) {
  const [palette, setPalette] = useState<Record<string, { fill: string; text: string }> | null>(null);
  const [chrome, setChrome] = useState({ surface: '#FFFFFF', fg: '#0F172A', border: '#E2E8F0', gold: '#DFD400' });
  const key = vars.join(',');
  useEffect(() => {
    const read = () => {
      const white = css('--color-white');
      // The darker of the two text tokens: --fg-default in light, --bg-app in dark.
      const [fg, app] = [css('--fg-default'), css('--bg-app')];
      const darker = contrastRatio(fg, white) >= contrastRatio(app, white) ? fg : app;
      const next: Record<string, { fill: string; text: string }> = {};
      for (const v of key.split(',')) {
        const fill = css(v);
        next[v] = { fill, text: readableTextColor(fill, white, darker) };
      }
      setPalette(next);
      setChrome({ surface: css('--bg-surface'), fg: css('--fg-default'), border: css('--bg-surface-subtle'), gold: css('--brand-gold-fixed') });
    };
    read();
    return watchTheme(read);
  }, [key]);
  return { palette, chrome };
}

function RateBadge({ bp }: { bp: number | null }) {
  const tone =
    bp === null ? 'border border-border-default bg-bg-surface text-fg-muted'
    : bp >= 8000 ? 'bg-finance-positive-bg text-finance-positive'
    : bp < 1000 ? 'bg-finance-warning-bg text-finance-warning'
    : 'border border-border-default bg-bg-surface text-fg-muted';
  const mark = bp === null ? '' : bp >= 8000 ? '✓ ' : bp < 1000 ? '! ' : '';
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${tone}`}>{mark}{pct(bp)}</span>;
}

export function ExplorerView({
  title,
  meta,
  note,
  an,
  tiles,
  legend,
  initial,
  hiddenCount,
  lastLevel,
  backHref,
  loggedIn,
}: {
  title: string;
  meta: string;
  note: string | null;
  an: number;
  tiles: Tile[];
  /** What each tile colour means at this level (DESIGN.md tokens). */
  legend: { text: string; culoare: string }[];
  initial: string;
  hiddenCount: number;
  lastLevel: boolean;
  /** The parent level (the breadcrumb's previous step); null at the root. */
  backHref: string | null;
  loggedIn: boolean;
}) {
  const [selected, setSelected] = useState(initial);
  const drawn = tiles.filter((t) => t.realizat > 0n);
  const { palette, chrome } = usePalette([...new Set(tiles.map((t) => t.culoare))]);
  const current = tiles.find((t) => t.cheie === selected) ?? tiles[0]!;
  // ECharts needs the token values (read on the client); HTML tiles and the panel header use the
  // tokens directly, with the text colour chosen on the server (contrast ≥ 4.5:1 before any script runs).
  const colorOf = (t: Tile) => palette?.[t.culoare] ?? { fill: `var(${t.culoare})`, text: 'var(--fg-default)' };
  const onTile = 'text-(--on-light) dark:text-(--on-dark)';
  const tileStyle = (t: Tile) => ({ background: `var(${t.culoare})`, ...tileTextStyle(t.culoare) });

  const select = (id: string) => {
    setSelected(id);
    const url = new URL(window.location.href);
    url.searchParams.set('sel', id);
    window.history.replaceState(null, '', url);
  };


  return (
    <>
      <section className={`${cardClass} flex min-w-0 flex-col`}>
        <h2 className="flex items-center gap-2 text-base font-bold">{title}</h2>
        <p className="mb-4 text-sm text-fg-muted tabular-nums">{meta}</p>

        <div className="hidden h-[550px] rounded-lg bg-bg-surface-subtle p-1 min-[700px]:block">
          {palette && (
            <Treemap
              tiles={drawn.map((t) => ({
                id: t.cheie,
                eticheta: t.eticheta,
                denumire: t.denumire,
                valoare: Number(t.realizat),
                suma: `${formatLei(t.realizat)} (${pct(t.pondere)})`,
                sumaScurta: formatLei(t.realizat),
                detaliu: `execuție ${pct(t.rataExecutie)}`,
                ...colorOf(t),
              }))}
              selected={current.cheie}
              onSelect={select}
              colors={chrome}
              label={`Treemap: ${drawn.map((t) => `${t.denumire} ${formatLei(t.realizat)}`).join('; ')}`}
            />
          )}
        </div>

        <div className="flex flex-col gap-1 rounded-lg bg-bg-surface-subtle p-1 min-[700px]:hidden">
          {drawn.map((t) => {
            const on = t.cheie === current.cheie;
            return (
              <button
                key={t.cheie}
                type="button"
                aria-pressed={on}
                onClick={() => select(t.cheie)}
                style={tileStyle(t)}
                className={`flex min-h-23 flex-col justify-between gap-1 rounded p-3 text-left ${onTile} ${on ? 'ring-3 ring-brand-gold-fixed ring-inset' : ''}`}
              >
                <span className="font-mono text-xs font-semibold opacity-90">{t.eticheta}</span>
                <span className="text-sm leading-tight font-bold">{t.denumire}</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {formatLei(t.realizat)} <span className="text-xs opacity-85">({pct(t.pondere)})</span>
                </span>
              </button>
            );
          })}
        </div>

        <ul aria-label="Legenda culorilor" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
          {legend.map((l) => (
            <li key={l.culoare} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-xs" style={{ background: `var(${l.culoare})` }} />
              {l.text}
            </li>
          ))}
        </ul>

        <p className="mt-3 text-xs text-fg-subtle">
          Click pe un dreptunghi îl selectează; „Vezi detaliile” coboară un nivel.
          {hiddenCount > 0 &&
            ` ${hiddenCount} ${hiddenCount === 1 ? 'linie cu plăți 0 sau negative apare' : 'linii cu plăți 0 sau negative apar'} doar în tabelul de mai jos.`}
          {lastLevel && ' Acesta este ultimul nivel din fișier.'}
        </p>
        {note && (
          <p className="mt-3 rounded-sm border-l-3 border-brand-gold bg-brand-gold-subtle px-3 py-2 text-xs text-fg-default">
            <strong className="text-brand-gold">Notă:</strong> {note}
          </p>
        )}
      </section>

      <aside className={`${cardClass} flex min-w-0 flex-col gap-4`} aria-label="Detalii">
        {/* A short announcement of the selection, instead of the whole panel (review of PR #11). */}
        <p role="status" className="sr-only">
          Selectat: {current.denumire}, {formatLei(current.realizat)}
        </p>
        {/* Fixed height for every node; long text is cut with „…” and shown in full on hover/focus. */}
        <div
          tabIndex={0}
          role="group"
          aria-label={`${current.eticheta}: ${current.denumire}`}
          className={`group relative flex h-37 flex-col gap-1 rounded-lg p-4 ${onTile}`}
          style={tileStyle(current)}
        >
          <span className="truncate font-mono text-xs font-bold opacity-90">{current.eticheta}</span>
          <h2 className="line-clamp-2 shrink-0 text-lg leading-tight font-extrabold">{current.denumire}</h2>
          <p className="line-clamp-2 text-sm">{current.descriere}</p>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-full z-20 mt-1 hidden rounded-md border border-border-default bg-bg-surface p-3 text-sm text-fg-default shadow-lg group-hover:block group-focus:block"
          >
            <strong className="block">{current.denumire}</strong>
            {current.descriere}
          </div>
        </div>

        <dl className="flex flex-col gap-2 rounded-lg border border-border-default bg-bg-surface-subtle p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-fg-muted">Plăți efectuate ({an}):</dt>
            <dd className="font-bold tabular-nums">{formatLei(current.realizat)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-fg-muted">Pondere în plăți totale:</dt>
            <dd className="font-bold tabular-nums">{pct(current.ponderePlati)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-fg-muted">Buget aprobat definitiv:</dt>
            <dd className="tabular-nums">{formatLei(current.aprobat)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-fg-muted">Rată de execuție:</dt>
            <dd>
              <RateBadge bp={current.rataExecutie} />
            </dd>
          </div>
        </dl>

        {current.note.map((n) => (
          <p key={n} className="rounded-sm border-l-3 border-brand-gold bg-brand-gold-subtle px-3 py-2 text-xs text-fg-default">
            <strong className="text-brand-gold">Notă:</strong> {n}
          </p>
        ))}

        <div className="flex flex-wrap gap-2">
          {backHref && (
            <Link
              href={backHref}
              scroll={false}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-4 py-2.5 text-sm font-bold whitespace-nowrap text-fg-default no-underline hover:border-brand-primary hover:text-brand-primary"
            >
              <span aria-hidden="true">←</span> Înapoi un nivel
            </Link>
          )}
          {current.href ? (
            <Link
              href={current.href}
              scroll={false}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-brand-primary-fixed px-4 py-2.5 text-sm font-bold whitespace-nowrap text-white no-underline hover:bg-brand-primary-hover dark:hover:text-bg-app"
            >
              Vezi detaliile <span aria-hidden="true">▾</span>
            </Link>
          ) : (
            <p className="basis-full text-center text-xs text-fg-muted">
              {current.linieUnica ? 'Nu există un nivel mai detaliat: acesta este singurul rând din fișier.' : 'Acesta este ultimul nivel din fișier.'}
            </p>
          )}
        </div>

        <Annotations key={current.cheie} node={current.nod} items={current.adnotari} loggedIn={loggedIn} loginHref={current.loginHref} />
      </aside>
    </>
  );
}
