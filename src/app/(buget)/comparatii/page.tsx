// DS-004 (/comparatii): year-over-year comparison by axis, LAG in SQL (C-003). The view is in
// the URL: ?axa=domeniu|sectiune|sursa|capitol&unitate=lei|per-locuitor (PATTERN-004).
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getComparison, listPopulation, perCapitaAvailable, type YearValue } from '../../../db/budget-queries';
import { chartYears, domainLines, sectionShares, type ChartSeries } from '../../../lib/budget/comparison-charts';
import { displayName } from '../../../lib/budget/display-name';
import { variationLabel } from '../../../lib/budget/variation-label';
import { readAxis, readUnit, type ComparisonAxis, type ComparisonUnit } from '../../../lib/budget/view-params';
import { formatBasisPoints, formatInteger, formatLei } from '../../../lib/money';
import { pageMetadata } from '../../../lib/site';
import { getDb } from '../../../server/db';
import { BudgetSkeleton, cardClass, CsvLink, DOMAIN_COLOR, EmptyState, MissingYearNote, pct, SECTION_COLOR, SwitchBar, TOKEN_VAR } from '../budget-ui';
import { ComparisonCharts } from './comparison-charts';

export const dynamic = 'force-dynamic';

const AXIS_LABEL: Record<ComparisonAxis, string> = {
  domeniu: 'Domenii cetățenești',
  sectiune: 'Funcționare / Investiții',
  sursa: 'Surse de venit',
  capitol: 'Capitole',
};

const hrefFor = (axa: ComparisonAxis, unitate: ComparisonUnit) => {
  const params = new URLSearchParams();
  if (axa !== 'domeniu') params.set('axa', axa);
  if (unitate !== 'lei') params.set('unitate', unitate);
  const query = params.toString();
  return query ? `/comparatii?${query}` : '/comparatii';
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const axis = readAxis(params.axa);
  const unit = readUnit(params.unitate);
  if (!axis.ok || !unit.ok) return {};
  const perCapita = unit.value === 'per-locuitor' ? ' per locuitor' : '';
  return pageMetadata({
    title: `Comparație an/an · ${AXIS_LABEL[axis.value]}${perCapita}`,
    description: `Execuțiile bugetare ale Comunei Șura Mare comparate an cu an pe ${AXIS_LABEL[axis.value].toLowerCase()}${perCapita}: aprobat, realizat, rata de execuție și variația față de anul publicat anterior.`,
    path: hrefFor(axis.value, unit.value),
  });
}

// The URL is checked before the Suspense boundary, so a bad parameter gets a real 404 (D-029).
export default async function ComparisonsPage({ searchParams }: Props) {
  const params = await searchParams;
  const axis = readAxis(params.axa);
  const unit = readUnit(params.unitate);
  if (!axis.ok || !unit.ok) notFound();
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <Comparisons axis={axis.value} unit={unit.value} />
    </Suspense>
  );
}

async function Comparisons({ axis, unit }: { axis: ComparisonAxis; unit: ComparisonUnit }) {
  const db = getDb();
  // The charts always show the domains (in the selected unit) and the sections (shares); the page's own
  // comparison is reused when its axis is one of them.
  const [comparison, byDomain, bySection, perCapita, population] = await Promise.all([
    getComparison(db, axis, unit),
    axis === 'domeniu' ? null : getComparison(db, 'domeniu', unit),
    axis === 'sectiune' && unit === 'lei' ? null : getComparison(db, 'sectiune', 'lei'),
    perCapitaAvailable(db),
    listPopulation(db),
  ]);
  // Per capita asked without population data: the toggle is hidden, so this URL is not reachable from the page.
  if (comparison === 'populatie_lipsa') notFound();

  const { axa, unitate, ani } = comparison;
  const domains = byDomain ?? comparison;
  const sections = bySection ?? comparison;
  const withColor = (series: ChartSeries[]) => series.map((x) => ({ ...x, culoare: TOKEN_VAR[x.cheie] ?? '--fg-subtle' }));
  const chartAxis = chartYears(ani);
  const revenue = axa === 'sursa';
  const realizedLabel = revenue ? 'Încasări' : 'Plăți';
  const approvedLabel = revenue ? 'prevederi definitive' : 'buget definitiv';
  const unitSuffix = unitate === 'per-locuitor' ? ' / locuitor' : '';
  // D-009 notes as numbered footnotes: one per text, with the years it applied to.
  const footnotes: { text: string; years: number[] }[] = [];
  const markers = new Map<string, number[]>();
  for (const r of comparison.randuri) {
    const own = new Set<number>();
    for (const v of r.ani) {
      for (const text of v.note) {
        let i = footnotes.findIndex((f) => f.text === text);
        if (i < 0) i = footnotes.push({ text, years: [] }) - 1;
        if (!footnotes[i]!.years.includes(v.an)) footnotes[i]!.years.push(v.an);
        own.add(i + 1);
      }
    }
    markers.set(r.cheie, [...own].sort((a, b) => a - b));
  }

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Comparație bugetară multi-anuală</h1>
        <p className="text-sm text-fg-muted">
          Execuțiile bugetare oficiale ale Comunei Șura Mare ({ani.join(', ')}), pe taxonomia comună. Variația se
          calculează față de anul publicat anterior.
        </p>
      </header>

      {ani.length === 0 ? (
        <EmptyState years={[]} hrefFor={() => '/comparatii'} />
      ) : (
        <>
          <SwitchBar
            urlKey={hrefFor(axa, unitate)}
            groups={[
              {
                label: 'Axa de comparație',
                short: 'Axă',
                choices: (Object.keys(AXIS_LABEL) as ComparisonAxis[]).map((a) => ({ href: hrefFor(a, unitate), text: AXIS_LABEL[a], current: a === axa })),
              },
              ...(perCapita
                ? [
                    {
                      label: 'Unitate',
                      short: 'Unitate',
                      choices: [
                        { href: hrefFor(axa, 'lei'), text: 'Lei nominali', current: unitate === 'lei' },
                        { href: hrefFor(axa, 'per-locuitor'), text: 'Per locuitor', current: unitate === 'per-locuitor' },
                      ],
                    },
                  ]
                : []),
            ]}
          />

          {unitate === 'per-locuitor' && (
            <p className="rounded-lg border border-border-default bg-bg-surface px-4 py-3 text-sm text-fg-default">
              Per locuitor: {populationText(population)}.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {comparison.totaluri.map((t, i) => (
              <div key={t.an} className={cardClass}>
                <p className="text-xs font-bold tracking-wide text-fg-muted uppercase">
                  Anul {t.an} · {realizedLabel} totale{unitSuffix}
                </p>
                <p className="my-2 text-xl font-extrabold tabular-nums">{formatLei(t.realizat)}</p>
                <p className="text-sm text-fg-muted tabular-nums">
                  {approvedLabel}: {formatLei(t.aprobat)} · {pct(t.rataExecutie)} execuție
                </p>
                <Variation value={t} previous={comparison.totaluri[i - 1]?.realizat ?? null} />
              </div>
            ))}
          </div>

          {domains !== 'populatie_lipsa' && sections !== 'populatie_lipsa' && (
            <ComparisonCharts
              {...chartAxis}
              lines={withColor(domainLines(domains))}
              shares={withColor(sectionShares(sections))}
              unitLabel={unitate === 'per-locuitor' ? 'lei / locuitor' : 'lei nominali'}
            />
          )}

          <section className={cardClass}>
            <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
              <h2 className="text-lg font-bold">
                {realizedLabel} pe {AXIS_LABEL[axa].toLowerCase()}
                {unitSuffix}
              </h2>
              {/* D-028: always in lei; a per-capita amount is not whole lei. */}
              <CsvLink href={hrefFor(axa, 'lei').replace('/comparatii', '/api/comparatii/csv')}>
                {unitate === 'lei' ? 'Export CSV' : 'Export CSV (lei)'}
              </CsvLink>
            </div>
            <p className="mb-1 text-sm text-fg-muted">
              Variația an/an este calculată în SQL cu LAG() peste anii publicați; 2024 se compară cu 2022.
            </p>
            <p className="mb-4 text-xs text-fg-muted">
              Legendă: <span className={`${badge} ${ATTENTION} font-semibold`}>variație peste 30%</span> /{' '}
              <span className={`${badge} ${ATTENTION} font-bold`}>peste 50%</span> față de anul publicat anterior.
              Rândurile cu 0 lei în toți anii sunt estompate.
            </p>
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead>
                  <tr className="bg-bg-surface-subtle text-left">
                    <th scope="col" className="px-3 py-2.5">
                      {axa === 'capitol' ? 'Capitol' : 'Categorie'}
                    </th>
                    {ani.map((y) => (
                      <th key={y} scope="col" className="px-3 py-2.5 text-right">
                        {y}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparison.randuri.map((r) => {
                    const color = DOMAIN_COLOR[r.cheie] ?? SECTION_COLOR[r.cheie];
                    // Zebra on --bg-app, hover on --bg-surface-subtle; a row with 0 in every year is dimmed (text stays ≥ 4.5:1).
                    const zero = r.ani.every((v) => v.realizat === 0n);
                    return (
                      <tr key={r.cheie} className={`border-b border-border-subtle align-top even:bg-bg-app hover:bg-bg-surface-subtle ${zero ? 'text-fg-muted' : ''}`}>
                        <td className="w-44 min-w-44 px-3 py-2.5 sm:w-auto">
                          <span className={`flex items-start gap-2 break-words ${zero ? 'font-normal' : 'font-semibold'}`}>
                            {color && <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${color}`} aria-hidden />}
                            {axa === 'capitol' && <span className="font-mono text-xs leading-5 text-fg-muted">{r.cheie}</span>}
                            <span>
                              {displayName(r.denumire)}
                              {markers.get(r.cheie)!.length > 0 && (
                                <sup className="ml-0.5 text-xs">
                                  {markers.get(r.cheie)!.map((n, i) => (
                                    <span key={n}>
                                      {i > 0 && ','}
                                      <a href={`#nota-${n}`} className="text-brand-primary" aria-label={`nota ${n}`}>
                                        {n}
                                      </a>
                                    </span>
                                  ))}
                                </sup>
                              )}
                            </span>
                          </span>
                        </td>
                        {r.ani.map((v, i) => (
                          <td key={v.an} className="px-3 py-2.5 text-right tabular-nums">
                            <span className="block whitespace-nowrap">{formatLei(v.realizat)}</span>
                            <Variation value={v} previous={r.ani[i - 1]?.realizat ?? null} compact />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {footnotes.length > 0 && (
              <ol className="mt-4 flex flex-col gap-1.5 border-t border-border-subtle pt-3 text-xs text-fg-muted">
                {footnotes.map((f, i) => (
                  <li key={f.text} id={`nota-${i + 1}`}>
                    <span className="font-semibold text-fg-default">
                      {i + 1}. {f.years.join(', ')}:
                    </span>{' '}
                    {f.text}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <MissingYearNote />
        </>
      )}
    </main>
  );
}

const badge = 'inline-block rounded-full px-2 py-0.5 whitespace-nowrap';
/** One neutral attention colour for both levels (DESIGN.md §2); the weight and the legend give the threshold. */
const ATTENTION = 'bg-finance-warning-bg text-finance-warning';
const NEUTRAL = 'border border-border-default bg-bg-surface text-fg-muted';

/**
 * Variation against the previous published year; colour always comes with the signed text. In the
 * table (compact) it is a small badge.
 */
function Variation({ value, previous, compact = false }: { value: YearValue; previous: bigint | null; compact?: boolean }) {
  const label = variationLabel(value, previous);
  if (label.kind === 'none') return null;
  const tone = label.kind === 'nou' ? null : label.bp > 5000 ? 'font-bold' : label.bp > 3000 ? 'font-semibold' : null;
  const text = label.kind === 'nou' ? `nou față de ${label.fataDeAn}` : `${formatBasisPoints(label.bp, { signed: true })} față de ${label.fataDeAn}`;
  if (compact) return <span className={`mt-1 text-xs ${badge} ${tone ? `${ATTENTION} ${tone}` : `${NEUTRAL} font-medium`}`}>{text}</span>;
  return <span className={`mt-2 block text-sm whitespace-nowrap ${tone ? `text-finance-warning ${tone}` : 'text-fg-muted'}`}>{text}</span>;
}

/** D-020: „4.529 locuitori, <source>”; years with a different value or source are listed apart. */
function populationText(rows: { an: number; populatie: number; sursa: string }[]): string {
  const groups = new Map<string, { populatie: number; sursa: string; ani: number[] }>();
  for (const r of rows) {
    const key = `${r.populatie}|${r.sursa}`;
    const g = groups.get(key) ?? { populatie: r.populatie, sursa: r.sursa, ani: [] };
    g.ani.push(r.an);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => `${formatInteger(g.populatie)} locuitori, ${g.sursa} (${g.ani.join(', ')})`)
    .join('; ');
}
