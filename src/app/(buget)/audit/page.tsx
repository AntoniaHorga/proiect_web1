// DS-005 (/audit): „Metodologie, audit și reconciliere”, built from the mock confirmed on
// 2026-12-01 (D-026). Every value comes from the published batches: the reconciliation report of
// each year (D-004, D-018), the taxonomy sentences (D-009), and the originals served by
// /audit/<an>/<tip> through FileStorageService (D-016). ?an= focuses one year (PATTERN-004);
// the published years are a sticky bar like DS-001/DS-004 (SwitchBar), and a year link lands at the reports.
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { getAuditYears, getTaxonomyLines, type AuditFile, type AuditYear } from '../../../db/audit-queries';
import { listPublishedYears } from '../../../db/budget-queries';
import {
  checksText,
  countOf,
  EXPLANATION_LABEL,
  STATUS_LABEL,
  uncategorizedSentences,
  yearSentences,
  type TaxonomyLine,
} from '../../../lib/budget/audit-texts';
import type { ReconciliationStatus } from '../../../lib/budget/reconcile';
import { readYear } from '../../../lib/budget/view-params';
import { formatBani } from '../../../lib/money';
import { pageMetadata } from '../../../lib/site';
import { getDb } from '../../../server/db';
import { publishedYears } from '../../../server/published-years';
import { BudgetSkeleton, cardClass, SwitchBar } from '../budget-ui';
import { ScrollToReports } from './scroll-to-reports';

export const dynamic = 'force-dynamic';

const formatDate = new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Bucharest' });
const KIND_LABEL = { expense: 'Cheltuieli', revenue: 'Venituri' } as const;
const KIND_PATH = { expense: 'cheltuieli', revenue: 'venituri' } as const;
const COLUMN_LABEL: Record<string, string> = {
  credite_bugetare_definitive: 'Credite definitive',
  plati_efectuate: 'Plăți efectuate',
  prevederi_definitive: 'Prevederi definitive',
  incasari_realizate: 'Încasări realizate',
};
const columnLabel = (column: string) => COLUMN_LABEL[column] ?? column;
const STATUS_ORDER: ReconciliationStatus[] = ['exact_match', 'rounded_match', 'discrepancy_detected'];
const STATUS_CLASS: Record<ReconciliationStatus, string> = {
  exact_match: 'bg-finance-positive-bg text-finance-positive',
  rounded_match: 'bg-brand-gold-subtle text-brand-gold',
  discrepancy_detected: 'bg-finance-critical-bg text-finance-critical',
};
/** A file with many differences stays readable; the rest is counted (as in /admin). */
const SHOWN_DIFFERENCES = 50;

const auditHref = (an: number) => `/audit?an=${an}`;
const icon = 'size-4 shrink-0 fill-none stroke-current stroke-2';
const h2 = 'mt-4 text-xl font-extrabold';
const yearLink = 'rounded-full border border-border-default bg-bg-surface px-3.5 py-1.5 text-sm font-semibold text-fg-default no-underline hover:border-brand-primary';
/** The explorer's „← Înapoi un nivel” button (DS-002), without flex-1. */
const backButton =
  'flex items-center justify-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-4 py-2.5 text-sm font-bold whitespace-nowrap text-fg-default no-underline hover:border-brand-primary hover:text-brand-primary';
const yearLinkCurrent = 'rounded-full border border-brand-primary bg-brand-primary px-3.5 py-1.5 text-sm font-bold text-bg-surface no-underline';

function Check() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={icon} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function StatusTag({ status }: { status: ReconciliationStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-xs font-bold ${STATUS_CLASS[status]}`}>
      {status === 'exact_match' ? (
        <Check />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={icon} strokeLinecap="round" strokeLinejoin="round">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        </svg>
      )}
      {STATUS_LABEL[status]}
    </span>
  );
}

function YearLinks({ years, focus }: { years: number[]; focus: number | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {years.map((y) => (
        <Link key={y} href={auditHref(y)} scroll={false} aria-current={y === focus ? 'true' : undefined} className={y === focus ? yearLinkCurrent : yearLink}>
          {y}
        </Link>
      ))}
    </div>
  );
}

/** Reported · computed · difference of the file's grand total; one row per column, on two lines at 360 px. */
function Totals({ file }: { file: AuditFile }) {
  const narrow = 'max-[480px]:grid max-[480px]:grid-cols-3 max-[480px]:gap-x-2';
  return (
    <table className="mt-2 w-full border-collapse text-sm tabular-nums max-[480px]:text-xs">
      <caption className="sr-only">Total general {KIND_LABEL[file.kind].toLowerCase()}: raportat, calculat și diferența, în lei</caption>
      <thead>
        <tr className={narrow}>
          <th scope="col" className="py-1 text-left text-xs font-semibold text-fg-muted max-[480px]:hidden">Total general</th>
          {['Raportat (lei)', 'Calculat (lei)', 'Diferență (lei)'].map((h) => (
            <th key={h} scope="col" className="py-1 pl-2 text-right align-bottom text-xs font-semibold text-fg-muted max-[480px]:pl-0">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {file.totals.map((t) => (
          <tr key={t.column} className={narrow}>
            <th scope="row" className="py-1 text-left font-semibold text-fg-muted max-[480px]:col-span-3 max-[480px]:pb-0">
              {columnLabel(t.column)}
            </th>
            <td className="py-1 pl-2 text-right whitespace-nowrap max-[480px]:pl-0">{formatBani(t.reported)}</td>
            <td className="py-1 pl-2 text-right whitespace-nowrap max-[480px]:pl-0">{formatBani(t.computed)}</td>
            <td className={`py-1 pl-2 text-right whitespace-nowrap max-[480px]:pl-0 ${t.difference === 0n ? '' : 'font-bold text-finance-critical'}`}>
              {formatBani(t.difference, { signed: true })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Differences({ year }: { year: AuditYear }) {
  const rows = year.files.flatMap((f) => f.differences.map((d) => ({ kind: f.kind, d })));
  const checks = year.files.reduce((n, f) => n + f.checkCount, 0);
  const cell = 'border-t border-border-default px-3 py-2 whitespace-nowrap';
  return (
    <div className="border-t border-border-default pt-3">
      <h4 className="text-sm font-bold">Diferențe pe capitole</h4>
      {rows.length === 0 ? (
        <p className="mt-2 flex items-start gap-2 rounded-md bg-finance-positive-bg p-3 text-sm text-fg-default">
          <span className="mt-0.5 text-finance-positive">
            <Check />
          </span>
          <span>
            Nicio diferență în {year.an}: toate cele {countOf(checks, 'verificări')} ale {year.files.length === 1 ? 'fișierului' : 'celor două fișiere'} au
            diferența 0,00 lei, deci nu există un tip de explicație de afișat.
          </span>
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-md border border-border-default">
          <table className="w-full border-collapse text-sm tabular-nums">
            <caption className="sr-only">Diferențe pe capitole în {year.an}</caption>
            <thead className="bg-bg-surface-subtle">
              <tr>
                {['Fișier', 'Cod', 'Coloana'].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 text-left font-bold whitespace-nowrap">
                    {h}
                  </th>
                ))}
                {['Raportat', 'Calculat', 'Diferență'].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 text-right font-bold whitespace-nowrap">
                    {h}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 text-left font-bold whitespace-nowrap">Explicație posibilă</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, SHOWN_DIFFERENCES).map(({ kind, d }, i) => (
                <tr key={i}>
                  <td className={cell}>{KIND_LABEL[kind]}</td>
                  <td className={`${cell} font-mono`}>{d.code}</td>
                  <td className={cell}>{columnLabel(d.amountColumn)}</td>
                  <td className={`${cell} text-right`}>{formatBani(d.reportedBani)} lei</td>
                  <td className={`${cell} text-right`}>{formatBani(d.computedBani)} lei</td>
                  <td className={`${cell} text-right font-bold`}>{formatBani(d.differenceBani, { signed: true })} lei</td>
                  <td className={cell}>{d.possibleExplanation ? EXPLANATION_LABEL[d.possibleExplanation] : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > SHOWN_DIFFERENCES && <p className="px-3 py-2 text-xs text-fg-muted">și încă {rows.length - SHOWN_DIFFERENCES} diferențe</p>}
        </div>
      )}
    </div>
  );
}

function ReportCard({ year, focused }: { year: AuditYear; focused: boolean }) {
  const status = year.files.map((f) => f.reconciliationStatus).reduce((a, b) => (STATUS_ORDER.indexOf(b) > STATUS_ORDER.indexOf(a) ? b : a));
  const dates = [...new Set(year.files.map((f) => (f.publishedAt ? formatDate.format(f.publishedAt) : null)).filter((d) => d !== null))];
  const justified = year.files.filter((f) => f.justification);
  return (
    <article
      id={`an-${year.an}`}
      className={`flex min-w-0 flex-col gap-3 rounded-lg bg-bg-surface p-4 shadow-sm max-[480px]:p-3 ${focused ? 'order-first col-span-full border-2 border-brand-primary' : 'border border-border-default'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">Execuție {year.an}</h3>
        <StatusTag status={status} />
      </div>
      {year.files.map((f) => (
        <div key={f.kind} className="border-t border-border-default pt-3">
          <h4 className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-sm font-bold">
            {KIND_LABEL[f.kind]} <span className="font-mono text-xs font-normal break-all text-fg-muted">{f.filename}</span>
          </h4>
          <Totals file={f} />
          <p className="mt-1.5 text-xs text-fg-muted">
            {checksText(f.checkCount, f.differences.length, f.kind)}
            {focused && f.differences.length > 0 ? ' (detaliate mai jos)' : ''}
          </p>
        </div>
      ))}
      {focused && <Differences year={year} />}
      <div className="grid gap-1 border-t border-border-default pt-3 text-sm text-fg-muted">
        {dates.length > 0 && (
          <div>
            Publicat pe <strong className="text-fg-default">{dates.join(' și ')}</strong>
          </div>
        )}
        {justified.length === 0 ? (
          <div>Justificare: nu a fost necesară ({status === 'exact_match' ? 'potrivire exactă' : 'rotunjire de cel mult 1,00 leu'})</div>
        ) : (
          justified.map((f) => (
            <div key={f.kind} className="grid gap-1">
              <div>
                Justificarea administratorului ({KIND_LABEL[f.kind].toLowerCase()}
                {f.publishedAt ? `, ${formatDate.format(f.publishedAt)}` : ''}):
              </div>
              <blockquote className="rounded-xs border-l-3 border-brand-primary bg-bg-surface-subtle px-3 py-2 break-words whitespace-pre-wrap text-fg-default">
                „{f.justification}”
              </blockquote>
            </div>
          ))
        )}
      </div>
      {!focused && (
        <Link href={auditHref(year.an)} scroll={false} className="text-sm font-bold text-brand-primary hover:text-brand-primary-hover">
          Vezi raportul pe capitole pentru {year.an} →
        </Link>
      )}
    </article>
  );
}

function MapSketch() {
  return (
    <div className={cardClass}>
      <svg viewBox="0 0 300 180" role="img" aria-labelledby="map-title" className="block h-auto w-full">
        <title id="map-title">
          Schiță orientativă: Comuna Șura Mare, cu satele Șura Mare și Hamba, pe DN14 Sibiu–Mediaș, la aproximativ 7 km nord-est de Sibiu
        </title>
        <path d="M70 28 L140 14 L214 24 L268 60 L248 116 L168 130 L84 118 L46 70 Z" fill="var(--brand-primary)" fillOpacity="0.12" stroke="var(--brand-primary)" strokeWidth="2" strokeDasharray="5 3" />
        <path d="M22 168 L104 70 L150 52 L292 14" stroke="var(--fg-muted)" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="226" y="2" width="62" height="18" rx="4" fill="var(--bg-surface-subtle)" stroke="var(--border-default)" />
        <text x="257" y="15" textAnchor="middle" fill="var(--fg-default)" fontSize="10" fontWeight="700">
          DN14 → Mediaș
        </text>
        <rect x="6" y="150" width="62" height="18" rx="4" fill="var(--bg-surface-subtle)" stroke="var(--border-default)" />
        <text x="37" y="163" textAnchor="middle" fill="var(--fg-default)" fontSize="10" fontWeight="700">
          ← Sibiu
        </text>
        <circle cx="112" cy="68" r="6" fill="var(--brand-primary)" />
        <text x="118" y="92" fill="var(--fg-default)" fontSize="11" fontWeight="800">
          Șura Mare
        </text>
        <circle cx="222" cy="84" r="5.5" fill="var(--brand-gold-fixed)" stroke="var(--fg-default)" strokeWidth="1.5" />
        <text x="222" y="106" textAnchor="middle" fill="var(--fg-default)" fontSize="11" fontWeight="700">
          Hamba
        </text>
      </svg>
      <p className="mt-2 text-xs font-bold text-fg-muted">Schiță orientativă, nu la scară</p>
      <ul className="mt-1 grid gap-1 text-sm text-fg-muted">
        <li>· Două sate: Șura Mare și Hamba</li>
        <li>· Pe DN14 Sibiu–Mediaș</li>
        <li>· La aproximativ 7 km nord-est de Sibiu</li>
      </ul>
    </div>
  );
}

const SOURCES: { href: string; text: string; detail: string }[] = [
  {
    href: 'https://primariasuramare.ro/transparenta-decizionala/documente-si-informatii-financiare/',
    text: 'Primăria Șura Mare — documente și informații financiare',
    detail: 'Execuțiile bugetare 2022, 2024 și 2025, colectate pe 10 noiembrie 2026',
  },
  {
    href: 'https://www.recensamantromania.ro/wp-content/uploads/2023/06/Tabel-1.05_1.05.2_actualizat.xls',
    text: 'INS, Recensământul 2021, tabelul 1.5.2',
    detail: 'Populația rezidentă: 4529 locuitori (la 1 decembrie 2021)',
  },
  {
    href: 'https://github.com/AntoniaHorga/proiect_web1/blob/main/DATA.md',
    text: 'DATA.md — documentația setului de date',
    detail: 'Fișierele, sumele lor de control (SHA-256) și situația licenței',
  },
];

function Sources() {
  return (
    <div className={cardClass}>
      <h3 className="mb-2 text-sm font-bold">Surse</h3>
      <ul className="grid gap-2 text-sm">
        {SOURCES.map((s) => (
          <li key={s.href}>
            <a href={s.href} className="text-brand-primary hover:text-brand-primary-hover">
              {s.text}
            </a>
            <span className="block text-xs text-fg-muted">{s.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Compare({ years, lines }: { years: number[]; lines: TaxonomyLine[] }) {
  return (
    <>
      <h2 className={h2}>Cum am comparat anii</h2>
      <p className="max-w-3xl text-base text-fg-muted">
        Liniile fiecărui an sunt puse în aceleași categorii (taxonomia comună), ca anii să poată fi comparați. Unde un an raportează aceiași bani sub alt
        cod, o spunem aici.
      </p>
      <section className="grid gap-4 lg:grid-cols-3">
        {years.map((an) => (
          <article key={an} className={`${cardClass} min-w-0`}>
            <h3 className="text-base font-bold">{an}</h3>
            <ul className="mt-2 grid list-disc gap-2 pl-5 text-sm">
              {yearSentences(an, lines).map((s) => (
                <li key={s.text}>
                  {s.text}
                  {s.note && <span className="mt-0.5 block text-fg-muted">{s.note}</span>}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <section className={cardClass}>
        <h3 className="text-base font-bold">Ce rămâne necategorisit și de ce</h3>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm">
          {uncategorizedSentences(lines).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

const GUIDE: [string, string][] = [
  [
    'Buget aprobat și plăți efectuate',
    '„Buget aprobat” înseamnă creditele bugetare definitive: suma maximă pe care primăria o poate cheltui în anul respectiv, după rectificări. „Plăți efectuate” sunt banii plătiți efectiv în acel an.',
  ],
  [
    'Funcționare și investiții',
    'Grupăm cheltuielile după titlul economic. „Funcționare”: salariile, bunurile și serviciile, dobânzile, transferurile, asistența socială, rambursările de credite și celelalte cheltuieli curente. „Investiții”: proiectele cu fonduri europene și PNRR (titlurile 56, 58, 60, 61) și activele nefinanciare și financiare (titlurile 71, 72).',
  ],
  [
    'Cum verificăm cifrele',
    'Comparăm totalul fiecărui capitol cu suma liniilor lui; o diferență de cel mult 1 leu este rotunjire, una mai mare blochează publicarea până la o justificare.',
  ],
];

function Guide() {
  return (
    <>
      <h2 className={h2}>Ghid rapid</h2>
      <section className="grid gap-4 lg:grid-cols-3">
        {GUIDE.map(([title, text], i) => (
          <article key={title} className={`${cardClass} min-w-0`}>
            <h3 className="mb-2 flex items-center gap-2 text-base font-bold">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-extrabold text-bg-surface">
                {i + 1}
              </span>
              {title}
            </h3>
            <p className="text-sm text-fg-muted">{text}</p>
          </article>
        ))}
      </section>
    </>
  );
}

const fileButton =
  'inline-flex items-center gap-1.5 rounded-md border border-border-default bg-bg-surface-subtle px-3 py-2 text-sm font-semibold text-fg-default no-underline hover:border-brand-primary';

function Downloads({ years, csvYears }: { years: AuditYear[]; csvYears: number[] }) {
  return (
    <>
      <h2 className={h2}>Descarcă fișierele</h2>
      <section className="grid gap-4 lg:grid-cols-3">
        {years.map((y) => (
          <article key={y.an} className={`${cardClass} flex min-w-0 flex-col gap-3`}>
            <div>
              <h3 className="text-base font-bold">Execuție {y.an}</h3>
              <p className="text-xs text-fg-muted">Fișierele importate, așa cum au fost citite</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {y.files.map((f) => (
                <a key={f.kind} href={`/audit/${y.an}/${KIND_PATH[f.kind]}`} className={fileButton}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" className={icon} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span className="break-all">{f.filename}</span>
                </a>
              ))}
              {csvYears.includes(y.an) && (
                <a href={`/api/explorator/csv?an=${y.an}`} className={fileButton}>
                  CSV din explorator ({y.an})
                </a>
              )}
            </div>
          </article>
        ))}
      </section>
      <p className="max-w-3xl text-sm text-fg-muted">
        Primăria publică execuțiile ca PDF; fișierele XLSX de mai sus au fost convertite din acele PDF-uri și sunt exact fișierele importate (DATA.md, §2).
        CSV-ul din explorator conține toate liniile de detaliu ale anului, în formatul exportului din explorator. Sursa nu are o licență deschisă declarată
        (DATA.md, §1).
      </p>
    </>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className={`${cardClass} mx-auto w-full max-w-xl text-center`}>
      <h2 className="mb-2 text-xl font-extrabold">{title}</h2>
      {children}
    </div>
  );
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const parsed = readYear((await searchParams).an);
  if (!parsed.ok) return {};
  const focus = parsed.value;
  if (focus === null) {
    return pageMetadata({
      title: 'Metodologie, audit și reconciliere',
      description: 'De unde vin cifrele bugetului Comunei Șura Mare, cum le verificăm la nivel de ban și fișierele oficiale din care au fost citite, pentru fiecare an publicat.',
      path: '/audit',
    });
  }
  return pageMetadata({
    title: `Audit și reconciliere ${focus}`,
    description: `Raportul de reconciliere al execuției bugetare ${focus} a Comunei Șura Mare: totaluri raportate și calculate, diferențe pe capitole și fișierele originale.`,
    path: auditHref(focus),
    index: (await publishedYears()).includes(focus),
  });
}

// The URL is checked before the Suspense boundary, so a bad ?an= gets a real 404 (D-029); the title
// and the method text are sent before the reports.
export default async function AuditPage({ searchParams }: Props) {
  const parsed = readYear((await searchParams).an);
  if (!parsed.ok) notFound();
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6">
      <section className="grid items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Metodologie, audit și reconciliere</h1>
          <p className="mt-2 max-w-3xl text-base text-fg-muted">
            De unde vin cifrele din acest explorator, cum le verificăm și cum puteți descărca fișierele din care au fost citite.
          </p>
          <div className="mt-4 grid max-w-3xl gap-2 text-sm">
            <p>
              Pentru fiecare fișier importat comparăm totalul raportat al fiecărui capitol și totalul general cu suma liniilor de detaliu, la nivel de ban. O
              diferență de cel mult 1,00 leu este considerată rotunjire. O diferență mai mare blochează publicarea până când administratorul scrie o
              justificare, care rămâne afișată mai jos.
            </p>
            <p>
              Sumele sunt cele din fișiere, nemodificate. Pe ecrane, denumirile scrise doar cu majuscule sunt afișate cu literă mică; în fișierele descărcate
              rămân ca în original.
            </p>
          </div>
        </div>
        <div className="flex max-w-md flex-col gap-3 min-[1100px]:max-w-none">
          <MapSketch />
          <Sources />
        </div>
      </section>

      <Suspense fallback={<BudgetSkeleton />}>
        <Reports focus={parsed.value} />
      </Suspense>
    </main>
  );
}

async function Reports({ focus }: { focus: number | null }) {
  const db = getDb();
  const [years, lines, csvYears] = await Promise.all([getAuditYears(db), getTaxonomyLines(db), listPublishedYears(db)]);
  const published = years.map((y) => y.an);
  return (
    <>
      {published.length === 0 ? (
        <Notice title="Niciun an publicat încă">
          <p className="text-fg-muted">Rapoartele de reconciliere și fișierele apar aici după ce administratorul publică un import.</p>
        </Notice>
      ) : (
        <>
          <ScrollToReports urlKey={focus === null ? '/audit' : auditHref(focus)} />
          <SwitchBar
            urlKey={focus === null ? '/audit' : auditHref(focus)}
            groups={[
              {
                label: 'Anii publicați',
                short: 'Ani',
                choices: [
                  { text: 'Toți anii', href: '/audit', current: focus === null },
                  ...published.map((y) => ({ text: String(y), href: auditHref(y), current: y === focus })),
                ],
              },
            ]}
          />
          {focus !== null && !published.includes(focus) && (
            <Notice title={`Anul ${focus} nu este publicat`}>
              <p className="mb-4 text-fg-muted">Pentru {focus} nu există o execuție bugetară importată și publicată. Anii publicați sunt:</p>
              <div className="flex justify-center">
                <YearLinks years={published} focus={null} />
              </div>
            </Notice>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">Rapoarte de reconciliere</h2>
            {focus !== null && (
              <Link href="/audit" scroll={false} className={backButton}>
                <span aria-hidden="true">←</span> Înapoi la toți anii
              </Link>
            )}
          </div>
          <section className="grid gap-4 lg:grid-cols-3">
            {years.map((y) => (
              <ReportCard key={y.an} year={y} focused={y.an === focus} />
            ))}
          </section>
          <Compare years={published} lines={lines} />
          <Guide />
          <Downloads years={years} csvYears={csvYears} />
        </>
      )}
    </>
  );
}
