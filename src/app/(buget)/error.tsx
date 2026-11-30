'use client';
// Error state of DS-001 and DS-004. The message never shows server details.
export default function BudgetError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <section role="alert" className="rounded-lg border border-finance-critical/30 bg-finance-critical-bg p-6">
        <h1 className="mb-2 text-lg font-bold text-finance-critical">Eroare la încărcarea indicatorilor bugetari</h1>
        <p className="mb-4 text-sm text-fg-default">Datele nu au putut fi calculate acum. Încearcă din nou peste câteva momente.</p>
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-brand-primary px-4 py-2 text-sm font-bold text-bg-surface hover:bg-brand-primary-hover"
        >
          Reîncearcă
        </button>
      </section>
    </main>
  );
}
