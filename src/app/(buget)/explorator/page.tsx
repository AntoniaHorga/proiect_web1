// DS-002 (/explorator): the budget explorer in the two Q-006 views. The view is in the URL:
// ?an=&view=functional|economic&domeniu=&cod=&titlu=&sectiune=&sel= (PATTERN-004). Data from
// getExplorer, the same function as C-004 (PATTERN-009).
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { listPublishedYears, resolveYear } from '../../../db/budget-queries';
import { approvedForNodes } from '../../../db/annotations';
import { getExplorer, type Explorer, type ExplorerSelection } from '../../../db/explorer-queries';
import { nodeKey, nodeOf } from '../../../lib/annotations';
import { displayName } from '../../../lib/budget/display-name';
import { describeNode, explorerHref, filterBarState, nodeKeys, type ExplorerChild, type ExplorerOutcome } from '../../../lib/budget/explorer';
import { CATEGORIES, NECATEGORISIT, NECATEGORISIT_LABEL } from '../../../lib/budget/taxonomy';
import { readExplorerParams, type ExplorerParams } from '../../../lib/budget/view-params';
import { pageMetadata } from '../../../lib/site';
import { formatBasisPoints, formatLei } from '../../../lib/money';
import { getDb } from '../../../server/db';
import { getCurrentUser } from '../../../server/guard';
import { defaultYear, publishedYears } from '../../../server/published-years';
import { BudgetSkeleton, cardClass, EmptyState, TOKEN_VAR } from '../budget-ui';
import { ExplorerView, type Tile } from './explorer-view';
import { FilterBar } from './filter-bar';

export const dynamic = 'force-dynamic';

const colorVar = (key: string) => TOKEN_VAR[key] ?? '--fg-subtle';

const LEVEL_TITLE: Record<Explorer['nivel'], string> = {
  domeniu: 'Domeniu',
  capitol: 'Capitol',
  subcapitol: 'Subcapitol',
  paragraf: 'Paragraf',
  titlu: 'Titlu',
  articol: 'Articol',
};
const pct = (bp: number | null) => (bp === null ? '—' : formatBasisPoints(bp));
const ROOT = { domeniu: null, cod: null, titlu: null };

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">{children}</main>;
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const label = (key: string) => (key === NECATEGORISIT ? NECATEGORISIT_LABEL : (CATEGORIES.find((c) => c.key === key)?.label ?? key));

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const read = readExplorerParams((name) => params[name]);
  if (!read.ok) return {};
  const { sel: _sel, ...s } = read.value;
  const years = await publishedYears();
  const an = s.an ?? defaultYear(years);
  const view = s.view === 'economic' ? 'vederea economică' : 'vederea funcțională';
  const node = [s.domeniu && label(s.domeniu), s.cod, s.titlu && `titlul ${s.titlu}`, s.sectiune && label(s.sectiune)].filter(Boolean).join(' · ');
  const title = `Explorator ${an ?? ''}`.trim() + (s.view === 'economic' ? ' · Vederea economică' : '') + (node ? ` · ${node}` : '');
  const description = `Cheltuielile Comunei Șura Mare${an ? ` în ${an}` : ''}, ${view}${node ? `, ${node}` : ''}: buget aprobat, plăți efectuate și rata de execuție, din fișierele oficiale.`;
  if (an === null || !years.includes(an)) return pageMetadata({ title, description, index: s.an === null });
  // Canonical: no sel (a selection inside the view) and no default year (D-029).
  return pageMetadata({ title, description, path: explorerHref({ ...s, an: an === defaultYear(years) ? null : an, sel: null }) });
}

// The URL is checked before the Suspense boundary, so a bad parameter gets a real 404 (D-029).
export default async function ExplorerPage({ searchParams }: Props) {
  const params = await searchParams;
  const read = readExplorerParams((name) => params[name]);
  if (!read.ok) notFound();
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <ExplorerBody params={read.value} />
    </Suspense>
  );
}

async function ExplorerBody({ params }: { params: ExplorerParams }) {
  const { sel, ...selection } = params;
  const db = getDb();

  // The year first, so every link below has a real year even when nothing is shown (review of PR #11).
  const resolved = await resolveYear(db, selection.an);
  if (!resolved) {
    const years = await listPublishedYears(db);
    return (
      <Shell>
        <h1 className="text-2xl font-bold">Explorator de buget</h1>
        <EmptyState years={years} hrefFor={(an) => explorerHref({ ...selection, ...ROOT, an })} />
      </Shell>
    );
  }
  const an = resolved.year;
  const years = resolved.years;
  const requested: ExplorerSelection = { ...selection, an };
  let explorer = await getExplorer(db, requested);
  // A level missing in the year (e.g. after a year switch): the root of that year, with a notice.
  let outcome: ExplorerOutcome = 'ok';
  if (explorer === 'nivel_inexistent' && (selection.domeniu || selection.cod)) {
    outcome = 'missing';
    explorer = await getExplorer(db, { ...requested, ...ROOT });
  }
  // The section filter can leave nothing (no line of that section in the year).
  if (typeof explorer === 'string') outcome = 'empty';
  const missing = outcome === 'missing';
  const { selection: s, csvHref } = filterBarState(requested, an, outcome);
  const href = (patch: Partial<ExplorerSelection>) => explorerHref({ ...s, ...patch });

  const filterBar = (
    <FilterBar
      urlKey={href({})}
      years={years.map((y) => ({ text: String(y), href: href({ an: y }), current: y === an }))}
      views={[
        { text: 'Funcțională', href: explorerHref({ an, view: 'functional', ...ROOT, sectiune: null }), current: s.view === 'functional' },
        { text: 'Economică', href: explorerHref({ an, view: 'economic', ...ROOT, sectiune: null }), current: s.view === 'economic' },
      ]}
      sections={[
        { text: 'Toate (100%)', href: href({ sectiune: null, titlu: null }), current: s.sectiune === null },
        { text: 'Investiții', href: href({ sectiune: 'investitii', titlu: null }), current: s.sectiune === 'investitii' },
        { text: 'Funcționare', href: href({ sectiune: 'functionare', titlu: null }), current: s.sectiune === 'functionare' },
      ]}
      sectionsEnabled={s.view === 'economic'}
      csvHref={csvHref}
    />
  );

  if (typeof explorer === 'string') {
    return (
      <Shell>
        {filterBar}
        <section className={`${cardClass} text-center`}>
          <h1 className="mb-2 text-lg font-bold">Niciun rezultat pentru filtrele curente</h1>
          <p className="mb-4 text-sm text-fg-muted">Nu există cheltuieli înregistrate pentru combinația de filtre selectată în anul {an}.</p>
          <Link href={explorerHref({ an, view: s.view, ...ROOT, sectiune: null })} scroll={false} className="text-sm font-semibold text-brand-primary">
            Resetează filtrele
          </Link>
        </section>
      </Shell>
    );
  }

  const e = explorer;
  // D-025: the approved annotations of every node of this level (a selection changes only client state).
  const levelKeys = nodeKeys(e.view, { domeniu: e.domeniu, cod: e.cod, titlu: e.titlu });
  const nodes = e.copii.map((c) => nodeOf(an, e.view, [...levelKeys, c.cheie]));
  const [approved, user] = await Promise.all([approvedForNodes(db, nodes), getCurrentUser()]);
  const tiles: Tile[] = e.copii.map((c, i) => ({
    ...toTile(c, e, an),
    nod: nodes[i]!,
    adnotari: (approved.get(nodeKey(nodes[i]!)) ?? []).map((a) => ({ id: a.id, author: a.author, body: a.body, date: formatDate.format(a.createdAt), dateTime: a.createdAt.toISOString() })),
    loginHref: `/login?next=${encodeURIComponent(explorerHref({ ...s, sel: c.cheie }))}`,
  }));
  const drawn = tiles.filter((t) => t.realizat > 0n);
  const initial = (sel && tiles.some((t) => t.cheie === sel) ? sel : (drawn[0] ?? tiles[0])!.cheie);
  const level = LEVEL_TITLE[e.nivel];
  // Only the colours drawn on the treemap (domains, or sections below a chapter in the economic view).
  const drawnKeys = new Set(e.copii.filter((c) => c.realizat > 0n).map((c) => c.culoare));
  const legend = [...CATEGORIES.map((c) => ({ key: c.key, text: c.label })), { key: NECATEGORISIT, text: NECATEGORISIT_LABEL }]
    .filter((c) => drawnKeys.has(c.key))
    .map((c) => ({ text: c.text, culoare: colorVar(c.key) }));

  const here = e.cale.at(-1)!;
  return (
    <Shell>
      <h1 className="text-2xl font-bold">
        Explorator {an} · {e.cale.length > 1 ? displayName(here.denumire) : s.view === 'functional' ? 'toate domeniile' : 'toate capitolele'}
      </h1>
      <nav aria-label="Nivel curent" className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
        <span>Navigare:</span>
        {e.cale.map((c, i) => {
          const name = displayName(c.denumire);
          const text = i === 0 ? `${name} ${an}` : c.cod ? `${c.cod} ${name}` : name;
          return i === e.cale.length - 1 ? (
            <span key={i} aria-current="location" className="font-bold text-fg-default">
              {text}
            </span>
          ) : (
            <span key={i} className="flex items-center gap-2">
              <Link href={href({ ...c.selectie })} scroll={false} className="font-semibold text-brand-primary no-underline hover:underline">
                {text}
              </Link>
              <span className="text-fg-subtle">/</span>
            </span>
          );
        })}
      </nav>

      {filterBar}

      {missing && (
        <p role="status" className="rounded-lg border border-brand-gold/40 bg-brand-gold-subtle px-4 py-3 text-sm text-fg-default">
          Nivelul cerut nu există în {an}; sunt afișate toate cheltuielile anului.
        </p>
      )}

      <div className="grid items-start gap-5 min-[1120px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <ExplorerView
          key={`${href({})}|${initial}`}
          title={`Hartă Ierarhică a Cheltuielilor (Treemap ${an}) · ${s.view === 'functional' ? 'Vederea funcțională' : 'Vederea economică'}`}
          meta={`Suprafața fiecărui dreptunghi reflectă proporția din plățile efectuate (Total nivel: ${formatLei(e.total.realizat)})`}
          note={e.note[0] ?? null}
          an={an}
          tiles={tiles}
          legend={legend}
          initial={initial}
          hiddenCount={tiles.length - drawn.length}
          lastLevel={tiles.every((t) => t.href === null)}
          backHref={e.cale.length > 1 ? href({ ...e.cale.at(-2)!.selectie }) : null}
          loggedIn={user !== null}
        />
      </div>

      <section className={cardClass} aria-labelledby="detaliu">
        <h2 id="detaliu" className="mb-3 text-base font-bold">
          Tabel: {level} ({e.copii.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm max-[699px]:block">
            <caption className="sr-only">
              {level}: buget aprobat definitiv, plăți efectuate, rată de execuție și pondere, {an}
            </caption>
            <thead className="max-[699px]:hidden">
              <tr className="bg-bg-surface-subtle text-left text-xs text-fg-muted">
                <th scope="col" className="px-3 py-2 font-semibold">{level}</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Buget aprobat definitiv</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Plăți efectuate</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Rată de execuție</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Pondere în nivel</th>
              </tr>
            </thead>
            <tbody className="max-[699px]:block">
              {e.copii.map((c, i) => (
                <Row key={c.cheie} child={c} tile={tiles[i]!} selHref={`${explorerHref({ ...s, sel: c.cheie })}#adnotari`} />
              ))}
            </tbody>
            <tfoot className="max-[699px]:block">
              <tr className="bg-bg-surface-subtle font-bold max-[699px]:block max-[699px]:py-2">
                <th scope="row" className="px-3 py-2 text-left max-[699px]:block max-[699px]:px-0">Total</th>
                <Cell label="Buget aprobat definitiv">{formatLei(e.total.aprobat)}</Cell>
                <Cell label="Plăți efectuate">{formatLei(e.total.realizat)}</Cell>
                <Cell label="Rată de execuție">{pct(e.total.rataExecutie)}</Cell>
                <Cell label="Pondere în nivel">{e.total.realizat > 0n ? '100,0%' : '—'}</Cell>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </Shell>
  );
}

const formatDate = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Bucharest' });

function toTile(c: ExplorerChild, e: Explorer, an: number): Omit<Tile, 'nod' | 'adnotari' | 'loginHref'> {
  return {
    cheie: c.cheie,
    eticheta: c.eticheta,
    denumire: displayName(c.denumire),
    culoare: colorVar(c.culoare),
    aprobat: c.aprobat,
    realizat: c.realizat,
    rataExecutie: c.rataExecutie,
    pondere: c.pondere,
    ponderePlati: c.ponderePlati,
    note: c.note,
    descriere: describeNode(c, an),
    href: c.detalii ? explorerHref({ an, view: e.view, sectiune: e.sectiune, ...c.detalii }) : null,
    linieUnica: c.linieUnica !== null,
  };
}

/** A value cell; below 700 px the rows stack and each value gets its column name. */
function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <td className="px-3 py-2 text-right tabular-nums max-[699px]:flex max-[699px]:justify-between max-[699px]:gap-2 max-[699px]:px-0 max-[699px]:py-0.5">
      <span className="text-xs font-normal text-fg-subtle min-[700px]:hidden">{label}</span>
      {children}
    </td>
  );
}

/** Each row links to its node (sel=), so the annotations of every line are reachable without the treemap (SEO review of PR #14). */
function Row({ child: c, tile, selHref }: { child: ExplorerChild; tile: Tile; selHref: string }) {
  return (
    <tr className="border-t border-border-default align-top max-[699px]:block max-[699px]:py-2">
      <th scope="row" className="px-3 py-2.5 text-left font-normal max-[699px]:block max-[699px]:px-0">
        <span aria-hidden="true" className="mr-1.5 inline-block size-2.5 rounded-xs" style={{ background: `var(${tile.culoare})` }} />
        {tile.href ? (
          <Link href={tile.href} scroll={false} className="font-semibold text-brand-primary no-underline hover:underline">
            {tile.denumire}
          </Link>
        ) : (
          tile.denumire
        )}
        {c.cod && <span className="block font-mono text-xs text-fg-subtle">{c.cod}</span>}
        <Link href={selHref} className="block text-xs font-semibold text-brand-primary">
          Adnotări ({tile.adnotari.length})
        </Link>
        {c.realizat <= 0n && (
          <span className="mt-1 inline-block rounded-sm bg-finance-warning-bg px-1.5 text-xs font-bold text-finance-warning">nu apare în treemap</span>
        )}
      </th>
      <Cell label="Buget aprobat definitiv">{formatLei(c.aprobat)}</Cell>
      <Cell label="Plăți efectuate">{formatLei(c.realizat)}</Cell>
      <Cell label="Rată de execuție">{pct(c.rataExecutie)}</Cell>
      <Cell label="Pondere în nivel">{pct(c.pondere)}</Cell>
    </tr>
  );
}
