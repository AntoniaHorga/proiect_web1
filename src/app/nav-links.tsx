'use client';
// The header links; the current section is marked with aria-current="page", a darker blue and
// the gold underline (DS-005 mock, DESIGN.md §6 brand-primary-fixed-active). The layout is shared
// by every page, so the current path is read on the client.
import { usePathname } from 'next/navigation';

const base = 'relative rounded-md px-3 py-2 text-sm font-semibold text-white no-underline hover:bg-white/10';
const current =
  'bg-brand-primary-fixed-active font-bold hover:bg-brand-primary-fixed-active after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.75 after:rounded-t-xs after:bg-brand-gold-fixed';

/** `/audit` is current on /audit and below it, `/` only on the home page. */
export const isCurrent = (pathname: string, href: string) => pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

export function HeaderLink({ href, children }: { href: string; children: string }) {
  const here = isCurrent(usePathname(), href);
  return (
    <a href={href} aria-current={here ? 'page' : undefined} className={here ? `${base} ${current}` : base}>
      {children}
    </a>
  );
}

const SECTIONS: [string, string][] = [
  ['/', 'Tablou de bord'],
  ['/explorator', 'Explorator'],
  ['/cautare', 'Căutare'],
  ['/comparatii', 'Comparații an/an'],
  ['/audit', 'Metodologie'],
];

export function NavLinks() {
  return (
    <nav aria-label="Ecrane" className="flex flex-wrap items-center gap-1">
      {SECTIONS.map(([href, label]) => (
        <HeaderLink key={href} href={href}>
          {label}
        </HeaderLink>
      ))}
    </nav>
  );
}
