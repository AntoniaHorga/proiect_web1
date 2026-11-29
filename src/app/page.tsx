// Temporary home page (replaced by DS-001): proves the live database answers.
import { asc } from 'drizzle-orm';
import { importBatches } from '../db/schema';
import { getDb } from '../server/db';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const batches = await getDb()
    .select({
      fiscalYear: importBatches.fiscalYear,
      kind: importBatches.kind,
      status: importBatches.status,
      reconciliationStatus: importBatches.reconciliationStatus,
      parserVersion: importBatches.parserVersion,
    })
    .from(importBatches)
    .orderBy(asc(importBatches.fiscalYear), asc(importBatches.kind), asc(importBatches.parserVersion));
  const cell = 'border-b border-border-default px-3 py-2.5 text-left';

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="mb-2 text-2xl font-bold">Explorator de buget local</h1>
      <p className="mb-6 text-sm text-fg-muted">Pagină temporară: fișierele importate în baza de date, până la tabloul de bord.</p>
      {batches.length === 0 ? (
        <p className="text-sm text-fg-muted">Niciun fișier importat.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border-default bg-bg-surface">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={cell}>An</th>
                <th className={cell}>Tip</th>
                <th className={cell}>Stare</th>
                <th className={cell}>Reconciliere</th>
                <th className={cell}>Versiune parser</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {batches.map((b) => (
                <tr key={`${b.fiscalYear}-${b.kind}-${b.parserVersion}`}>
                  <td className={cell}>{b.fiscalYear}</td>
                  <td className={cell}>{b.kind === 'expense' ? 'Cheltuieli' : 'Venituri'}</td>
                  <td className={cell}>{b.status}</td>
                  <td className={cell}>{b.reconciliationStatus ?? '—'}</td>
                  <td className={cell}>{b.parserVersion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
