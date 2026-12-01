// DS-003 (/cautare): "Unde s-au dus banii?" — line names that contain the query, in every
// published year (D-021). The query is in the URL (?q=, PATTERN-004); data from searchLines,
// the same function as C-006 (PATTERN-009). Built from the approved mock without the thumbnails,
// citizen tags, filters and summary card (not in the plan) and Mod Analitic (D-027). The CSV of every
// result is C-007 (D-028).
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { searchLines, SEARCH_LIMIT, type SearchResult } from '../../../db/explorer-queries';
import { displayName } from '../../../lib/budget/display-name';
import { explorerHref } from '../../../lib/budget/explorer';
import { highlightParts } from '../../../lib/budget/search';
import { readQuery } from '../../../lib/budget/view-params';
import { formatBasisPoints, formatInteger, formatLei } from '../../../lib/money';
import { pageMetadata } from '../../../lib/site';
import { getDb } from '../../../server/db';
import { BudgetSkeleton, cardClass, CsvLink } from '../budget-ui';

export const dynamic = 'force-dynamic';

function Highlight({ text, q }: { text: string; q: string }) {
  const parts = highlightParts(text, q);
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts[0]}
      <mark className="rounded-xs bg-brand-gold-subtle px-0.5 text-brand-gold">{parts[1]}</mark>
      {parts[2]}
    </>
  );
}

function Result({ r, q, an }: { r: SearchResult; q: string; an: number }) {
  const expense = r.tip === 'cheltuieli';
  const width = Math.max(0, Math.min(10000, r.rataExecutie ?? 0)) / 100;
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border-default bg-bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="font-mono text-xs font-bold text-brand-primary">{r.cod}</span>
          <h3 className="text-base font-bold break-words">
            <Highlight text={displayName(r.denumire)} q={q} />
          </h3>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${expense ? 'bg-dual-operating-bg text-fg-default' : 'bg-finance-positive-bg text-finance-positive'}`}>
          {expense ? 'Cheltuieli' : 'Venituri'}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-md bg-bg-surface-subtle p-3 text-sm">
        <div>
          <dt className="text-xs text-fg-muted">{expense ? 'Credite definitive' : 'Prevederi definitive'}</dt>
          <dd className="font-semibold tabular-nums">{formatLei(r.aprobat)}</dd>
        </div>
        <div>
          <dt className="text-xs text-fg-muted">{expense ? 'Plăți efectuate' : 'Încasări realizate'}</dt>
          <dd className="font-bold tabular-nums">{formatLei(r.realizat)}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-fg-muted">Execuție:</span>
          <span className="h-1.5 w-24 overflow-hidden rounded bg-bg-surface-subtle" aria-hidden="true">
            <span className="block h-full bg-brand-primary" style={{ width: `${width}%` }} />
          </span>
          <span className="font-bold tabular-nums">{r.rataExecutie === null ? '—' : formatBasisPoints(r.rataExecutie)}</span>
        </div>
        {r.explorator && (
          <Link
            href={explorerHref({ an, view: 'functional', domeniu: r.explorator.domeniu, cod: r.explorator.cod, titlu: null, sectiune: null, sel: r.explorator.sel })}
            className="font-semibold text-brand-primary no-underline hover:underline"
          >
            Vezi în Explorator →
          </Link>
        )}
      </div>
    </article>
  );
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const raw = (await searchParams).q;
  const q = Array.isArray(raw) ? null : readQuery(raw);
  if (q?.ok && q.value) {
    return pageMetadata({
      title: `Căutare: „${q.value}”`,
      description: `Liniile bugetului Comunei Șura Mare care conțin „${q.value}”, în fiecare an publicat: sume aprobate, plăți sau încasări și rata de execuție.`,
      path: `/cautare?${new URLSearchParams({ q: q.value })}`,
    });
  }
  return pageMetadata({
    title: 'Căutare în buget',
    description: 'Unde s-au dus banii comunei Șura Mare? Caută în denumirile oficiale ale cheltuielilor și veniturilor, în fiecare an publicat.',
    path: '/cautare',
  });
}

// The URL is checked before the Suspense boundary, so a repeated ?q= gets a real 404 (D-029).
export default async function SearchPage({ searchParams }: Props) {
  const raw = (await searchParams).q;
  if (Array.isArray(raw)) notFound();
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <Search raw={raw} />
    </Suspense>
  );
}

async function Search({ raw }: { raw: string | undefined }) {
  const q = readQuery(raw);
  const search = q.ok && q.value !== null ? await searchLines(getDb(), q.value) : null;
  const found = search ? search.ani.reduce((n, a) => n + a.total, 0) : 0;
  const years = search?.ani.map((a) => a.an) ?? [];

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6">
      <section className={cardClass}>
        <h1 className="mb-2 text-2xl font-extrabold">Unde s-au dus banii comunei Șura Mare?</h1>
        <p className="mb-4 text-sm text-fg-muted">
          Caută direct în denumirile oficiale ale capitolelor, subcapitolelor și paragrafelor de cheltuieli și ale veniturilor
          {years.length ? ` (${[...years].sort().join(', ')})` : ''}.
        </p>
        <form role="search" action="/cautare" method="get" className="flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">
            Caută în bugetul local
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={typeof raw === 'string' ? raw : ''}
            minLength={3}
            maxLength={100}
            required
            placeholder="Exemplu: iluminat, școală, canalizare, drumuri…"
            className="min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 py-2.5 text-base text-fg-default"
          />
          <button type="submit" className="rounded-md bg-brand-primary-fixed px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app">
            Caută
          </button>
        </form>
        <p className="mt-3 text-xs text-fg-subtle">
          Căutarea nu ține cont de majuscule și diacritice.
        </p>
      </section>

      {!q.ok && (
        <p role="status" className="rounded-lg border border-brand-gold/40 bg-brand-gold-subtle px-4 py-3 text-sm text-fg-default">
          Scrieți cel puțin 3 caractere (cel mult 100).
        </p>
      )}

      {search && q.ok && q.value && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-fg-muted" role="status">
              {found === 0
                ? `Niciun rezultat pentru „${q.value}” în fișierele oficiale.`
                : `${formatInteger(found)} ${found === 1 ? 'rezultat găsit' : 'rezultate găsite'} în fișierele oficiale.`}
            </p>
            {found > 0 && <CsvLink href={`/api/cautare/csv?${new URLSearchParams({ q: q.value })}`}>Exportă rezultatele CSV</CsvLink>}
          </div>
          {search.ani.map((y) => (
            <section key={y.an} aria-labelledby={`an-${y.an}`} className="flex flex-col gap-3">
              <h2 id={`an-${y.an}`} className="text-lg font-bold">
                Anul {y.an} · {y.total === 0 ? 'niciun rezultat' : `${formatInteger(y.total)} ${y.total === 1 ? 'rezultat' : 'rezultate'}`}
              </h2>
              {y.total > SEARCH_LIMIT && (
                <p className="text-xs text-fg-subtle">
                  Sunt afișate primele {SEARCH_LIMIT}, după plăți / încasări. Restrângeți căutarea pentru celelalte.
                </p>
              )}
              {y.rezultate.map((r) => (
                <Result key={`${r.tip}-${r.cod}-${r.denumire}`} r={r} q={q.value!} an={y.an} />
              ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
