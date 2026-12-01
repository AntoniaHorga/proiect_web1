// DS-002 filter bar: year, view, section (economic view only, Q-006), CSV export, each in a fixed slot.
// Sticky under the header; at 360 px it is one compact row of picks showing the current values. Links keep the scroll
// position (scroll={false}). Segmented and Pick are reused by the DS-001 / DS-004 bars (budget-ui.tsx).
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Choice {
  text: string;
  href: string;
  current: boolean;
}

// The invisible bold copy (::after, from data-text) reserves the bold width, so a choice does not
// change the control's width when it becomes current.
const segment = (current: boolean) =>
  `inline-flex flex-col items-center rounded px-3 py-1.5 text-sm no-underline duration-150 after:invisible after:h-0 after:overflow-hidden after:font-bold after:content-[attr(data-text)] ${
    current ? 'bg-bg-surface font-bold text-brand-primary shadow-sm' : 'font-medium text-fg-muted hover:text-brand-primary'
  }`;

export function Segmented({ label, choices }: { label: string; choices: Choice[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-fg-muted">{label}:</span>
      <div className="inline-flex flex-wrap rounded-md border border-border-default bg-bg-surface-subtle p-0.5">
        {choices.map((c) => (
          <Link key={c.text} href={c.href} scroll={false} aria-current={c.current ? 'page' : undefined} data-text={c.text} className={segment(c.current)}>
            {c.text}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function Pick({ label, value, choices, hint, end, id }: { label: string; value: string; choices: Choice[]; hint?: string; end?: boolean; id: string }) {
  return (
    // Keyed by the URL so a pick closes after navigation.
    <details key={id} className={`relative min-w-0 ${label === 'An' ? 'flex-none basis-15' : 'flex-1'}`}>
      <summary
        aria-label={`${label}: ${value}`}
        className="flex min-h-11 cursor-pointer list-none flex-col justify-center rounded-md border border-border-default bg-bg-surface-subtle px-1.5 py-1 [&::-webkit-details-marker]:hidden"
      >
        <span className="text-xs font-bold tracking-wide text-fg-subtle uppercase after:content-['_▾']">{label}</span>
        <span className="truncate text-xs font-bold text-fg-default">{value}</span>
      </summary>
      <div
        className={`absolute top-full z-50 mt-1 flex min-w-40 flex-col rounded-md border border-border-default bg-bg-surface p-1 shadow-lg ${end ? 'right-0' : 'left-0'}`}
      >
        {choices.map((c) => (
          <Link
            key={c.text}
            href={c.href}
            scroll={false}
            aria-current={c.current ? 'page' : undefined}
            className={`rounded-sm px-3 py-2.5 text-sm no-underline ${c.current ? 'bg-brand-primary font-bold text-bg-surface' : 'text-fg-default'}`}
          >
            {c.text}
          </Link>
        ))}
        {hint && <p className="max-w-56 px-3 py-2 text-xs text-fg-subtle">{hint}</p>}
      </div>
    </details>
  );
}

export const csvIcon: ReactNode = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export function FilterBar({
  years,
  views,
  sections,
  sectionsEnabled,
  csvHref,
  urlKey,
}: {
  years: Choice[];
  views: Choice[];
  sections: Choice[];
  sectionsEnabled: boolean;
  /** Null when there is nothing to export (an empty filter result). */
  csvHref: string | null;
  urlKey: string;
}) {
  const hint = 'Funcționare = titlurile 10, 20, 30, 40, 55, 57, 59, 81, 85 · Investiții = titlurile 56, 58, 60, 61, 71, 72.';
  const currentText = (choices: Choice[]) => choices.find((c) => c.current)?.text ?? '—';
  // Every control keeps its place in both views: the CSV slot is always there, and from 1240 px (and at
  // 360 px) so is the Secțiune slot, empty (no text, nothing to focus) when it does not apply; its fixed
  // height keeps the bar's height (2 hint lines). Between 700 and 1239 px Secțiune takes a new row, only
  // in the economic view, so the functional view has no empty row.
  return (
    <div data-testid="bara-filtre" className="sticky top-0 z-40 rounded-xl border border-border-default bg-bg-surface p-2 shadow-lg min-[700px]:px-5 min-[700px]:py-4">
      <nav aria-label="Filtre" className="hidden grid-cols-[auto_auto_minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 min-[700px]:grid">
        <Segmented label="An" choices={years} />
        <Segmented label="Vedere" choices={views} />
        <div
          className={`col-span-full row-start-2 flex-wrap content-start items-center gap-2 min-[1240px]:col-span-1 min-[1240px]:col-start-3 min-[1240px]:row-start-1 min-[1240px]:flex min-[1240px]:min-h-20 min-[1240px]:justify-center ${sectionsEnabled ? 'flex' : 'hidden'}`}
        >
          {sectionsEnabled && (
            <>
              <Segmented label="Secțiune" choices={sections} />
              <span className="basis-full text-xs text-fg-subtle">{hint}</span>
            </>
          )}
        </div>
        <div className="col-start-4 row-start-1">
          {csvHref && (
            <a
              href={csvHref}
              className="flex items-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-fg-default no-underline hover:border-brand-primary hover:text-brand-primary"
            >
              {csvIcon} Export CSV
            </a>
          )}
        </div>
      </nav>
      <nav aria-label="Filtre" className="flex items-stretch gap-1.5 min-[700px]:hidden">
        <Pick id={`an-${urlKey}`} label="An" value={currentText(years)} choices={years} />
        <Pick id={`view-${urlKey}`} label="Vedere" value={currentText(views)} choices={views} />
        {sectionsEnabled ? <Pick id={`sec-${urlKey}`} label="Secțiune" value={currentText(sections)} choices={sections} end /> : <div className="min-w-0 flex-1" />}
        {csvHref ? (
          <a
            href={csvHref}
            aria-label="Export CSV"
            title="Export CSV"
            className="flex flex-none basis-10 items-center justify-center rounded-md border border-border-default bg-bg-surface text-fg-default"
          >
            {csvIcon}
          </a>
        ) : (
          <div className="flex-none basis-10" />
        )}
      </nav>
    </div>
  );
}
