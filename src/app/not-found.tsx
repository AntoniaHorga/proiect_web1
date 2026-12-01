// D-029 (review #27): the 404 page in Romanian, in the EmptyState card style.
import type { Metadata } from 'next';
import { cardClass } from './(buget)/budget-ui';

export const metadata: Metadata = { title: 'Pagina nu există', robots: { index: false, follow: false } };

export default function NotFound() {
  const link = 'rounded-full border border-border-default bg-bg-surface px-3 py-1.5 text-sm font-semibold text-fg-default no-underline hover:border-brand-primary';
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      <section className={`${cardClass} text-center`}>
        <h1 className="mb-2 text-2xl font-bold">Pagina nu există</h1>
        <p className="mx-auto mb-4 max-w-xl text-sm text-fg-muted">
          Adresa nu corespunde niciunei pagini sau are un parametru greșit (de exemplu un an scris greșit). Puteți porni de la tabloul de bord sau căuta
          direct în buget.
        </p>
        <nav aria-label="Pagini principale" className="flex flex-wrap justify-center gap-2">
          <a href="/" className={link}>
            Tablou de bord
          </a>
          <a href="/cautare" className={link}>
            Căutare în buget
          </a>
        </nav>
      </section>
    </main>
  );
}
