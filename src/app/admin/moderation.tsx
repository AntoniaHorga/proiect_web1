// DS-007, D-025: the pending annotations, oldest first. Each decision is its own form with only
// the id and the decision; the text is rendered as text.
import type { PendingAnnotation } from '../../db/annotations';
import type { AnnotationNode } from '../../lib/annotations';
import { CATEGORIES } from '../../lib/budget/taxonomy';
import { moderateAnnotationAction } from './actions';

const formatDateTime = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' });
const DOMAIN = new Map(CATEGORIES.filter((c) => c.axis === 'domain').map((c) => [c.key, c.label]));

/** "2025 · funcțională · Educație și Cultură › 65.02" */
function nodeLabel(n: AnnotationNode): string {
  const codes = n.view === 'functional' ? [n.domeniu ? (DOMAIN.get(n.domeniu) ?? n.domeniu) : null, n.cod] : [n.cod, n.titlu && `titlul ${n.titlu}`, n.articol];
  return `${n.an} · vederea ${n.view === 'functional' ? 'funcțională' : 'economică'} · ${codes.filter(Boolean).join(' › ')}`;
}

function Decision({ id, decision, label, className }: { id: number; decision: 'approved' | 'rejected'; label: string; className: string }) {
  return (
    <form action={moderateAnnotationAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
      <button type="submit" className={`rounded-md px-3 py-1.5 text-xs font-bold ${className}`}>{label}</button>
    </form>
  );
}

export function Moderation({ items }: { items: PendingAnnotation[] }) {
  return items.length === 0 ? (
    <p className="text-sm text-fg-muted">Nicio adnotare în așteptare.</p>
  ) : (
    <ul className="flex flex-col gap-3">
      {items.map((a) => (
        <li key={a.id} className="flex flex-col gap-2 rounded-lg border border-border-default bg-bg-surface-subtle p-3.5">
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span className="font-bold break-words text-fg-default">{a.author}</span>
            <span className="text-fg-muted tabular-nums">{formatDateTime.format(a.createdAt)}</span>
          </div>
          <p className="font-mono text-xs font-bold break-words text-brand-primary">{nodeLabel(a.node)}</p>
          <p className="text-sm whitespace-pre-wrap break-words text-fg-default">{a.body}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Decision id={a.id} decision="rejected" label="Respinge"
              className="border border-finance-critical bg-bg-surface text-finance-critical hover:bg-finance-critical hover:text-white" />
            <Decision id={a.id} decision="approved" label="Aprobă public" className="bg-finance-positive text-white" />
          </div>
        </li>
      ))}
    </ul>
  );
}
