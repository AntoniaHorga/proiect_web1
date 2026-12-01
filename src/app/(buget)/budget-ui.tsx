// Shared pieces of DS-001 and DS-004 (server components). Bars are CSS (D-002 owner note):
// the width comes from a basis-point value computed in SQL; colours are DESIGN.md tokens.
import type { ReactNode } from 'react';
import { formatBasisPoints } from '../../lib/money';
import { csvIcon, Pick, Segmented, type Choice } from './explorator/filter-bar';

/** Static class names so Tailwind generates them (DESIGN.md §2, the 7 domains). */
export const DOMAIN_COLOR: Record<string, string> = {
  drumuri_transport: 'bg-domain-drumuri',
  apa_canalizare_mediu: 'bg-domain-apa',
  iluminat_dezvoltare: 'bg-domain-iluminat',
  educatie_cultura: 'bg-domain-educatie',
  asistenta_sociala_sanatate: 'bg-domain-social',
  administratie: 'bg-domain-administratie',
  agricultura: 'bg-domain-agricultura',
};

export const SECTION_COLOR: Record<string, string> = {
  functionare: 'bg-dual-operating',
  investitii: 'bg-dual-investment',
};

/** The same colours as CSS custom properties, for canvas charts (treemap, DS-004 charts) that read them on the client. */
export const TOKEN_VAR: Record<string, string> = {
  drumuri_transport: '--domain-drumuri',
  apa_canalizare_mediu: '--domain-apa',
  iluminat_dezvoltare: '--domain-iluminat',
  educatie_cultura: '--domain-educatie',
  asistenta_sociala_sanatate: '--domain-social',
  administratie: '--domain-administratie',
  agricultura: '--domain-agricultura',
  functionare: '--dual-operating',
  investitii: '--dual-investment',
};

export const cardClass = 'rounded-lg border border-border-default bg-bg-surface p-4 shadow-sm sm:p-6';

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={cardClass}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside && <div className="text-xs text-fg-subtle">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A horizontal bar; `bp` is clamped to 0–100%. */
export function Bar({ bp, color, label }: { bp: number | null; color: string; label: string }) {
  const width = Math.max(0, Math.min(10000, bp ?? 0)) / 100;
  return (
    <div className="h-2 overflow-hidden rounded bg-bg-surface-subtle" role="img" aria-label={label}>
      <div className={`h-full rounded ${color}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export const pct = (bp: number | null) => (bp === null ? '—' : formatBasisPoints(bp));

/** Pill links that keep the view in the URL (PATTERN-004); the current one has aria-current. */
export function PillLinks({ label, items }: { label: string; items: { href: string; text: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={item.current ? 'page' : undefined}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold no-underline duration-150 ${
            item.current
              ? 'border-brand-primary bg-brand-primary text-bg-surface'
              : 'border-border-default bg-bg-surface text-fg-default hover:border-brand-primary'
          }`}
        >
          {item.text}
        </a>
      ))}
    </nav>
  );
}

/**
 * The year / axis switches of DS-001 and DS-004, sticky under the header like the DS-002 filter bar
 * (same Segmented and Pick). At 360 px each group is one compact pick. Links keep the scroll position.
 */
export function SwitchBar({ groups, aside, urlKey }: { groups: { label: string; short: string; choices: Choice[] }[]; aside?: ReactNode; urlKey: string }) {
  const currentText = (choices: Choice[]) => choices.find((c) => c.current)?.text ?? '—';
  return (
    <div data-testid="bara-comutatoare" className="sticky top-0 z-40 rounded-xl border border-border-default bg-bg-surface p-2 shadow-lg min-[700px]:px-5 min-[700px]:py-3">
      <div className="hidden flex-wrap items-center justify-between gap-4 min-[700px]:flex">
        <div className="flex flex-wrap items-center gap-4">
          {groups.map((g) => (
            <nav key={g.label} aria-label={g.label}>
              <Segmented label={g.short} choices={g.choices} />
            </nav>
          ))}
        </div>
        {aside}
      </div>
      <div className="flex items-center gap-1.5 min-[700px]:hidden">
        {groups.map((g) => (
          <Pick key={g.label} id={`${g.short}-${urlKey}`} label={g.short} value={currentText(g.choices)} choices={g.choices} />
        ))}
        {aside && <div className="flex-none px-1.5">{aside}</div>}
      </div>
    </div>
  );
}

/** A CSV download (D-028), the DS-002 „Export CSV” button. */
export function CsvLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-fg-default no-underline hover:border-brand-primary hover:text-brand-primary"
    >
      {csvIcon} {children}
    </a>
  );
}

/** SCOPE §2.1: 2023 is missing from the public archive and is never estimated. */
export function MissingYearNote() {
  return (
    <p className="rounded-lg border border-brand-gold/40 bg-brand-gold-subtle px-4 py-3 text-sm text-fg-default">
      <strong>Notă metodologică:</strong> execuția bugetară pe anul 2023 lipsește din arhiva publică a Primăriei Șura
      Mare (doar raportări parțiale până la luna 09). Anul 2024 se compară cu 2022, cu eticheta „față de 2022”; nu
      estimăm valori pentru 2023.
    </p>
  );
}

export function EmptyState({ years, hrefFor }: { years: number[]; hrefFor: (year: number) => string }) {
  return (
    <section className={`${cardClass} text-center`}>
      <h2 className="mb-2 text-lg font-bold">Nu există date bugetare publicate</h2>
      <p className="mx-auto mb-4 max-w-xl text-sm text-fg-muted">
        Pentru anul selectat nu există un raport de execuție bugetară publicat.
        {years.length > 0 ? ' Alege unul dintre anii publicați.' : ' Datele apar după publicarea lor din panoul de administrare.'}
      </p>
      {years.length > 0 && (
        <div className="flex justify-center">
          <PillLinks label="Ani publicați" items={years.map((y) => ({ href: hrefFor(y), text: String(y), current: false }))} />
        </div>
      )}
    </section>
  );
}

/**
 * The skeleton shown while a page's SQL aggregations run (was loading.tsx). Each page validates its
 * URL first and renders this as the fallback of its own Suspense, so a bad parameter gets a real
 * 404 (D-029, PATTERN-016).
 */
export function BudgetSkeleton() {
  const block = 'animate-pulse rounded-lg bg-bg-surface-subtle';
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6" aria-busy="true">
      <p className="sr-only">Se încarcă indicatorii bugetari…</p>
      <div className={`${block} h-40`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} h-32`} />
        ))}
      </div>
      <div className={`${block} h-72`} />
    </div>
  );
}
