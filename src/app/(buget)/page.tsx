// DS-001 (/): the dashboard that answers the journalist's question (SCOPE §2.3) for the year in
// `?an=` (PATTERN-004). Data from getSummary / getSignals, the same functions as C-001 / C-002.
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getSignals, getSummary, listPublishedYears, type KeyRow, type Signals } from '../../db/budget-queries';
import { displayName } from '../../lib/budget/display-name';
import { investmentSummary, negativeBalanceNote } from '../../lib/budget/dashboard-texts';
import { readYear } from '../../lib/budget/view-params';
import { formatBasisPoints, formatInteger, formatLei } from '../../lib/money';
import { pageMetadata } from '../../lib/site';
import { getDb } from '../../server/db';
import hero from '../../../public/images/sura_mare_de_sus.jpg';
import { defaultYear, publishedYears } from '../../server/published-years';
import { Bar, BudgetSkeleton, cardClass, DOMAIN_COLOR, EmptyState, MissingYearNote, pct, Section, SECTION_COLOR, SwitchBar } from './budget-ui';

export const dynamic = 'force-dynamic';

const hrefFor = (year: number) => `/?an=${year}`;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const year = readYear((await searchParams).an);
  if (!year.ok) return {};
  const years = await publishedYears();
  const an = year.value ?? defaultYear(years);
  if (an === null) return pageMetadata({ title: 'Tablou de bord', description: DESCRIPTION('anii publicați'), path: '/' });
  if (!years.includes(an)) return pageMetadata({ title: `Tablou de bord ${an}`, description: DESCRIPTION(String(an)), index: false });
  return pageMetadata({ title: `Tablou de bord ${an}`, description: DESCRIPTION(String(an)), path: an === defaultYear(years) ? '/' : hrefFor(an) });
}

const DESCRIPTION = (an: string) =>
  `Execuția bugetară ${an} a Comunei Șura Mare (județul Sibiu): buget aprobat, plăți, încasări, investiții și semnale automate, din fișierele oficiale.`;

// The URL is checked before the Suspense boundary, so a bad ?an= gets a real 404 (D-029).
export default async function DashboardPage({ searchParams }: Props) {
  const year = readYear((await searchParams).an);
  if (!year.ok) notFound();
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <Dashboard year={year.value} />
    </Suspense>
  );
}

async function Dashboard({ year }: { year: number | null }) {
  const db = getDb();
  const [summary, signals] = await Promise.all([getSummary(db, year), getSignals(db, year)]);

  if (!summary || !signals) {
    const years = await listPublishedYears(db);
    return (
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold">Tablou de bord</h1>
        <EmptyState years={years} hrefFor={hrefFor} />
      </main>
    );
  }

  const { an, kpi } = summary;
  const invest = summary.investitii.find((r) => r.an === an);
  const range = `${summary.aniPublicati[0]}–${summary.aniPublicati.at(-1)}`;

  return (
    <main>
      <section className="relative overflow-hidden bg-brand-primary-fixed text-white">
        <Image src={hero} alt="" preload fetchPriority="high" sizes="100vw" className="absolute inset-0 h-full w-full object-cover object-[center_45%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-primary-fixed/95 via-brand-primary-fixed/85 to-brand-primary-fixed/60" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:py-12">
          <div>
            <p className="mb-4 inline-block rounded-full border border-brand-gold-fixed/60 bg-white/10 px-3 py-1 text-xs font-bold tracking-wide">
              COMUNA ȘURA MARE · BUGET DESCHIS {range}
            </p>
            <h1 className="mb-4 text-2xl leading-tight font-extrabold sm:text-3xl lg:text-4xl">
              Cum au evoluat investițiile în comuna Șura Mare în perioada {range} și câți dintre banii alocați au fost
              cheltuiți efectiv?
            </h1>
            {invest && (
              <p className="max-w-2xl text-base text-white/90">
                În {an}, pentru investiții au fost aprobate credite de{' '}
                <strong className="tabular-nums">{formatLei(invest.aprobat)}</strong>, din care s-au plătit{' '}
                <strong className="tabular-nums">{formatLei(invest.realizat)}</strong> ({pct(invest.rataExecutie)}).
              </p>
            )}
            <p className="mt-3 max-w-2xl text-sm text-white/90 tabular-nums">{investmentSummary(summary.investitii)}</p>
          </div>
          <aside className="rounded-xl border border-white/20 bg-brand-primary-fixed/80 p-5 shadow-lg" aria-label={`Bilanț rapid ${an}`}>
            <p className="mb-3 text-xs font-bold tracking-wide text-brand-gold-fixed uppercase">Bilanț rapid {an}</p>
            <dl className="grid grid-cols-2 gap-3">
              <Snapshot value={formatLei(kpi.bugetAprobat)} label="buget definitiv aprobat" />
              <Snapshot value={formatLei(kpi.plati)} label={`plăți efectuate (${pct(kpi.rataExecutieCheltuieli)})`} />
              <Snapshot value={pct(invest?.rataExecutie ?? null)} label="rata de execuție a investițiilor" />
              {summary.perLocuitor ? (
                <Snapshot
                  value={formatLei(summary.perLocuitor.plati)}
                  label={`plăți / locuitor (${formatInteger(summary.perLocuitor.populatie)} loc., ${summary.perLocuitor.sursa})`}
                />
              ) : (
                <Snapshot value={formatLei(kpi.incasari)} label={`încasări realizate (${pct(kpi.rataExecutieVenituri)})`} />
              )}
            </dl>
          </aside>
        </div>
      </section>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
        <SwitchBar
          urlKey={hrefFor(an)}
          groups={[{ label: 'Anul afișat', short: 'An', choices: summary.aniPublicati.map((y) => ({ href: hrefFor(y), text: String(y), current: y === an })) }]}
          aside={
            <a href="/comparatii" className="text-sm font-semibold text-brand-primary">
              Comparații an/an →
            </a>
          }
        />

        <Section title={`Investiții ${range}: credite aprobate și plăți efectuate`} aside="Titlurile 56, 58, 60, 61, 71, 72">
          <div className="grid gap-4 md:grid-cols-3">
            {summary.investitii.map((r) => (
              <InvestmentYear key={r.an} row={r} current={r.an === an} />
            ))}
          </div>
          <div className="mt-6">
            <SectionSplit rows={kpi.platiPeSectiune} total={kpi.plati} an={an} />
          </div>
        </Section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi title="Buget total aprobat" value={formatLei(kpi.bugetAprobat)} meta={[`credite bugetare definitive ${an}`]} />
          <Kpi
            title="Încasări realizate"
            badge={`${pct(kpi.rataExecutieVenituri)} din prevăzut`}
            value={formatLei(kpi.incasari)}
            meta={kpi.incasariPeSursa.map((s) => `${s.denumire}: ${formatLei(s.realizat)} (${pct(s.pondere)})`)}
          />
          <Kpi
            title="Cheltuieli plătite"
            badge={`${pct(kpi.rataExecutieCheltuieli)} din aprobat`}
            value={formatLei(kpi.plati)}
            meta={kpi.platiPeSectiune.map((s) => `${s.denumire}: ${formatLei(s.realizat)}`)}
          />
          <Kpi
            title="Sold (încasări − plăți)"
            value={formatLei(kpi.sold)}
            meta={[`încasări realizate minus plăți efectuate în ${an}`]}
            note={negativeBalanceNote(kpi.sold)}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Section title={`Plăți pe cele 7 domenii cetățenești (${an})`}>
            <ul className="flex flex-col">
              {summary.domenii.map((d) => (
                <li key={d.cheie} className="flex flex-col gap-1.5 border-b border-border-subtle py-2.5 last:border-b-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className={`size-2.5 shrink-0 rounded-full ${DOMAIN_COLOR[d.cheie] ?? 'bg-fg-subtle'}`} aria-hidden />
                      {d.denumire}
                    </span>
                    <span className="tabular-nums text-fg-muted">
                      {formatLei(d.realizat)} ({pct(d.pondere)})
                    </span>
                  </div>
                  <Bar bp={d.pondere} color={DOMAIN_COLOR[d.cheie] ?? 'bg-fg-subtle'} label={`${d.denumire}: ${pct(d.pondere)} din plăți`} />
                </li>
              ))}
            </ul>
          </Section>
          <SignalsPanel signals={signals} />
        </div>

        <MissingYearNote />
      </div>
    </main>
  );
}

function Snapshot({ value, label }: { value: string; label: string }) {
  return (
    // dt before dd (HTML); flex-col-reverse keeps the value on top visually.
    <div className="flex min-w-0 flex-col-reverse rounded-lg bg-white/10 p-3">
      <dt className="mt-0.5 text-xs text-white/80">{label}</dt>
      <dd className="text-base font-extrabold break-words tabular-nums sm:text-lg">{value}</dd>
    </div>
  );
}

function Kpi({ title, value, badge, meta, note }: { title: string; value: string; badge?: string; meta: string[]; note?: string | null }) {
  return (
    <div className={`${cardClass} flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold tracking-wide text-fg-muted uppercase">{title}</h2>
        {badge && <span className="rounded bg-bg-surface-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-fg-muted">{badge}</span>}
      </div>
      <p className="text-xl font-extrabold tabular-nums">{value}</p>
      {note && <p className="rounded-md bg-bg-surface-subtle px-2.5 py-2 text-xs text-fg-muted">{note}</p>}
      <ul className="mt-auto flex flex-col gap-0.5 text-xs text-fg-subtle tabular-nums">
        {meta.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );
}

function InvestmentYear({ row, current }: { row: KeyRow; current: boolean }) {
  return (
    <div className={`rounded-lg border p-4 ${current ? 'border-brand-primary' : 'border-border-default'}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-bold">Anul {row.an}</span>
        <span className="rounded bg-dual-investment-bg px-2 py-0.5 text-xs font-bold text-fg-default tabular-nums">
          {pct(row.rataExecutie)} executat
        </span>
      </div>
      <dl className="mb-3 grid gap-1 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-fg-muted">Credite aprobate</dt>
          <dd className="tabular-nums">{formatLei(row.aprobat)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-fg-muted">Plăți efectuate</dt>
          <dd className="font-semibold tabular-nums">{formatLei(row.realizat)}</dd>
        </div>
      </dl>
      <Bar bp={row.rataExecutie} color="bg-dual-investment" label={`Execuție investiții ${row.an}: ${pct(row.rataExecutie)}`} />
      {row.fataDeAn !== null && row.variatie !== null && (
        <p className="mt-2 text-xs text-fg-subtle tabular-nums">
          Plăți {formatBasisPoints(row.variatie, { signed: true })} față de {row.fataDeAn}
        </p>
      )}
    </div>
  );
}

function SectionSplit({ rows, total, an }: { rows: KeyRow[]; total: bigint; an: number }) {
  const shown = rows.filter((r) => r.realizat !== 0n);
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">
        Funcționare vs. Investiții în plățile {an} <span className="font-normal text-fg-subtle tabular-nums">(total {formatLei(total)})</span>
      </p>
      <div className="flex h-3 overflow-hidden rounded bg-bg-surface-subtle" role="img" aria-label="Ponderea Funcționare vs. Investiții">
        {shown.map((r) => (
          <div key={r.cheie} className={SECTION_COLOR[r.cheie] ?? 'bg-fg-subtle'} style={{ width: `${Math.max(0, r.pondere ?? 0) / 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {shown.map((r) => (
          <li key={r.cheie} className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full ${SECTION_COLOR[r.cheie] ?? 'bg-fg-subtle'}`} aria-hidden />
            {r.denumire}: <span className="tabular-nums">{pct(r.pondere)} ({formatLei(r.realizat)})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Large variations are not errors: one neutral attention colour, the level in the text (DESIGN.md §2).
const LEVEL = {
  majora: { text: 'Variație peste 50%', box: 'border-2 border-finance-warning/50 bg-finance-warning-bg', title: 'text-finance-warning' },
  atentie: { text: 'Variație peste 30%', box: 'border border-finance-warning/30 bg-finance-warning-bg', title: 'text-finance-warning' },
  nou: { text: 'Subcapitol nou', box: 'border border-border-default bg-bg-surface-subtle', title: 'text-fg-default' },
} as const;

function SignalsPanel({ signals }: { signals: Signals }) {
  const count = signals.variatii.length + signals.executieScazuta.length;
  return (
    <Section title="Semnale automate" aside={`${count} semnale · pe subcapitol, la plăți (D-010)`}>
      {signals.fataDeAn === null && (
        <p className="mb-3 text-sm text-fg-muted">Primul an publicat: nu există un an anterior pentru variații.</p>
      )}
      <p className="mb-3 text-xs text-fg-muted">
        Legendă: variație peste 30% / peste 50% față de anul publicat anterior; execuție 0% sau sub 10% din credite.
      </p>
      {count === 0 && <p className="text-sm text-fg-muted">Niciun semnal pentru {signals.an}.</p>}
      <ul className="flex max-h-[36rem] flex-col gap-3 overflow-y-auto">
        {signals.variatii.map((v) => {
          const level = LEVEL[v.nivel];
          return (
            <li key={v.cod} className={`rounded-lg p-3 ${level.box}`}>
              <p className={`text-xs font-bold uppercase ${level.title}`}>
                {level.text} · față de {signals.fataDeAn}
              </p>
              <p className="mt-1 text-sm font-semibold break-words text-fg-default">{displayName(v.denumire)}</p>
              <p className="mt-1 text-sm text-fg-default tabular-nums">
                {formatLei(v.platiAnterior)} → {formatLei(v.plati)}
                {v.variatie !== null && <> ({formatBasisPoints(v.variatie, { signed: true })})</>}, diferență{' '}
                {formatLei(v.diferenta)}
              </p>
              <p className="mt-1 font-mono text-xs text-fg-muted">Cod {v.cod}</p>
            </li>
          );
        })}
        {signals.executieScazuta.map((e) => (
          <li key={`e-${e.cod}`} className="rounded-lg border border-finance-warning/30 bg-finance-warning-bg p-3">
            <p className="text-xs font-bold text-finance-warning uppercase">
              {e.nivel === 'zero' ? 'Execuție 0%' : 'Execuție sub 10%'}
            </p>
            <p className="mt-1 text-sm font-semibold break-words text-fg-default">{displayName(e.denumire)}</p>
            <p className="mt-1 text-sm text-fg-default tabular-nums">
              Credite {formatLei(e.credite)}, plăți {formatLei(e.plati)} ({pct(e.rataExecutie)})
            </p>
            <p className="mt-1 font-mono text-xs text-fg-muted">Cod {e.cod}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
