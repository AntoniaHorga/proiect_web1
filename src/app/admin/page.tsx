// DS-007: upload (D-024), annotation moderation (D-025), "Importuri & reconciliere" (D-004,
// D-018) and "Utilizatori"; taxonomy editing and locality_stats come with later plans.
import { countPending, listPending } from '../../db/annotations';
import { listLayouts } from '../../db/layouts';
import { listBatchesWithChecks, type BatchReport } from '../../db/publish';
import { listUsers } from '../../lib/auth/users';
import { BANI_PER_LEU } from '../../lib/money';
import type { PossibleExplanation, ReconciliationStatus } from '../../lib/budget/reconcile';
import { getDb } from '../../server/db';
import { requireRole } from '../../server/guard';
import { PublishForm } from './publish-form';
import { Moderation } from './moderation';
import { ResetPasswordForm } from './reset-form';
import { UploadForm } from './upload-form';
import { MAPPING_SLOT } from './upload-messages';

const formatDate = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Bucharest' });
const formatLei = new Intl.NumberFormat('ro-RO');

/** Bani as "1.234,56 lei", in integers only (D-007). */
function lei(bani: bigint): string {
  const abs = bani < 0n ? -bani : bani;
  const rest = (abs % BANI_PER_LEU).toString().padStart(2, '0');
  return `${bani < 0n ? '−' : ''}${formatLei.format(abs / BANI_PER_LEU)},${rest} lei`;
}

const KIND: Record<string, string> = { expense: 'Cheltuieli', revenue: 'Venituri' };
const STATUS: Record<ReconciliationStatus, { label: string; className: string }> = {
  exact_match: { label: 'Potrivire exactă', className: 'bg-finance-positive-bg text-finance-positive' },
  rounded_match: { label: 'Rotunjire ≤ ±1,00 leu', className: 'bg-finance-warning-bg text-finance-warning' },
  discrepancy_detected: { label: 'Discrepanță > ±1,00 leu', className: 'bg-finance-critical-bg text-finance-critical' },
};
const EXPLANATION: Record<PossibleExplanation, string> = {
  rounding: 'Rotunjire',
  duplicated_total_row: 'Rând de total dublat',
  negative_amount: 'Sumă negativă (stornare)',
  missing_subchapter: 'Subcapitol lipsă',
  unexplained: 'Fără explicație automată',
};
/** A file with many differences stays readable; the rest is counted. */
const SHOWN_DIFFERENCES = 50;

function BatchCard({ batch }: { batch: BatchReport }) {
  const status = batch.reconciliationStatus ? STATUS[batch.reconciliationStatus] : null;
  const label = `${KIND[batch.kind] ?? batch.kind} ${batch.fiscalYear}`;
  const cell = 'border-b border-border-default px-2 py-1.5 text-left align-top';
  return (
    <li className="rounded-lg border border-border-default bg-bg-surface-subtle p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold">{label}</h3>
          <p className="break-all text-xs text-fg-muted">
            {batch.sourceFilename} · parser v{batch.parserVersion} · {batch.checkCount} verificări
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>}
          {batch.status === 'published' && (
            <span className="rounded-full border border-border-default px-2.5 py-1 text-xs font-bold">
              Publicat{batch.publishedAt ? ` · ${formatDate.format(batch.publishedAt)}` : ''}
            </span>
          )}
        </div>
      </div>

      {batch.differences.length === 0 ? (
        <p className="mb-3 text-sm text-fg-muted">Toate verificările se potrivesc la ban.</p>
      ) : (
        <div className="relative mb-3 overflow-x-auto">
          <table className="w-full min-w-2xl border-collapse text-xs">
            <thead>
              <tr>
                <th className={cell}>Cod</th>
                <th className={cell}>Coloană</th>
                <th className={`${cell} text-right`}>Raportat</th>
                <th className={`${cell} text-right`}>Calculat</th>
                <th className={`${cell} text-right`}>Diferență</th>
                <th className={cell}>Explicație posibilă</th>
              </tr>
            </thead>
            <tbody>
              {batch.differences.slice(0, SHOWN_DIFFERENCES).map((d, i) => (
                <tr key={i}>
                  <td className={`${cell} tabular-nums`}>{d.code}<span className="block text-fg-muted">rând {d.sourceRow}</span></td>
                  <td className={`${cell} break-all`}>{d.amountColumn}</td>
                  <td className={`${cell} text-right tabular-nums`}>{lei(d.reportedBani)}</td>
                  <td className={`${cell} text-right tabular-nums`}>{lei(d.computedBani)}</td>
                  <td className={`${cell} text-right font-bold tabular-nums ${d.status === 'discrepancy_detected' ? 'text-finance-critical' : ''}`}>
                    {lei(d.differenceBani)}
                  </td>
                  <td className={cell}>{d.possibleExplanation ? EXPLANATION[d.possibleExplanation] : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {batch.differences.length > SHOWN_DIFFERENCES && (
            <p className="mt-2 text-xs text-fg-muted">și încă {batch.differences.length - SHOWN_DIFFERENCES} diferențe</p>
          )}
        </div>
      )}

      {batch.justification && (
        <p className="mb-3 whitespace-pre-wrap break-words text-xs"><strong>Justificare:</strong> {batch.justification}</p>
      )}
      {batch.status === 'reconciled' && (
        <PublishForm importId={batch.id} label={label} needsJustification={batch.reconciliationStatus === 'discrepancy_detected'} />
      )}
    </li>
  );
}

export default async function AdminPage() {
  const admin = await requireRole('admin', '/admin');
  const [batches, rows, pending, pendingCount, layouts] = await Promise.all([
    listBatchesWithChecks(getDb()),
    listUsers(getDb()),
    listPending(getDb()),
    countPending(getDb()),
    listLayouts(getDb()),
  ]);
  const cell = 'border-b border-border-default px-3 py-2.5 text-left align-middle';
  const card = 'min-w-0 rounded-xl border border-border-default bg-bg-surface p-6 shadow-sm';
  const cardHead = 'mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-3';

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      {/* One page heading (SEO review of PR #14); the cards keep the confirmed mock's look. */}
      <h1 className="sr-only">Administrare</h1>
      <div className="grid items-start gap-6 min-[1120px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className={card} aria-labelledby="upload-title">
          <h2 id="upload-title" className={`${cardHead} text-base font-extrabold`}>
            <span className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              Import fișier
            </span>
          </h2>
          <UploadForm saved={layouts.map((l) => ({ id: String(l.id), label: l.name, layout: l.layout }))} />
        </section>

        <section className={card} aria-labelledby="moderation-title">
          <div className={cardHead}>
            <h2 id="moderation-title" className="flex items-center gap-2 text-base font-extrabold">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Moderare adnotări
            </h2>
            <span className="rounded-sm bg-brand-gold-subtle px-2 py-0.5 text-xs font-bold text-brand-gold">{pendingCount} în așteptare</span>
          </div>
          <Moderation items={pending} />
          {pendingCount > pending.length && (
            <p className="mt-3 text-xs text-fg-muted">și încă {pendingCount - pending.length} în așteptare, afișate după ce le decizi pe acestea</p>
          )}
        </section>
      </div>
      <div id={MAPPING_SLOT} className="contents" />

      <section className="rounded-xl border border-border-default bg-bg-surface p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            Importuri &amp; raport de reconciliere
          </h2>
          <span className="text-xs text-fg-muted">Publicarea înlocuiește importul publicat înainte pentru același an.</span>
        </div>
        {batches.length === 0 ? (
          <p className="text-sm text-fg-muted">Niciun import.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {batches.map((b) => <BatchCard key={b.id} batch={b} />)}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border-default bg-bg-surface p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
            Utilizatori
          </h2>
          <span className="text-xs text-fg-muted">Resetarea parolei închide toate sesiunile utilizatorului.</span>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-fg-muted">Niciun utilizator înregistrat.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-3xl border-collapse text-sm">
              <thead>
                <tr>
                  <th className={cell}>Nume</th>
                  <th className={cell}>Email</th>
                  <th className={cell}>Rol</th>
                  <th className={cell}>Creat la</th>
                  <th className={cell}>Parolă nouă (minim 8 caractere)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td className={`${cell} break-words`}>
                      <strong>{u.name}</strong>
                      {u.id === admin.id && ' (tu)'}
                    </td>
                    <td className={`${cell} break-all`}>{u.email}</td>
                    <td className={cell}>{u.role}</td>
                    <td className={`${cell} tabular-nums text-fg-muted`}>{formatDate.format(u.createdAt)}</td>
                    <td className={cell}>
                      {u.id === admin.id ? <span className="text-fg-muted">—</span> : <ResetPasswordForm userId={u.id} userName={u.name} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
