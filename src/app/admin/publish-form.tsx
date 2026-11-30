'use client';
import { useActionState, useState } from 'react';
import { MAX_JUSTIFICATION_LENGTH, MIN_JUSTIFICATION_LENGTH } from '../../lib/budget/reconcile';
import type { FormState } from '../auth-messages';
import { publishBatchAction } from './actions';

/** D-004: a discrepancy needs a justification; the server checks it again from the database status. */
export function PublishForm({ importId, label, needsJustification }: { importId: number; label: string; needsJustification: boolean }) {
  const [state, action, pending] = useActionState(publishBatchAction, {} as FormState);
  const [text, setText] = useState(state.values?.justification ?? '');
  const length = text.trim().length;
  const inputId = `justification-${importId}`;
  const enough = !needsJustification || length >= MIN_JUSTIFICATION_LENGTH;

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="importId" value={importId} />
      {needsJustification && (
        <div>
          <label htmlFor={inputId} className="flex flex-wrap justify-between gap-2 text-xs font-bold text-fg-default">
            <span>Justificare obligatorie a discrepanței (minim {MIN_JUSTIFICATION_LENGTH} caractere):</span>
            <span className={`tabular-nums ${enough ? 'text-finance-positive' : 'text-finance-critical'}`}>
              {length}/{MIN_JUSTIFICATION_LENGTH} caractere
            </span>
          </label>
          <textarea id={inputId} name="justification" required minLength={MIN_JUSTIFICATION_LENGTH} maxLength={MAX_JUSTIFICATION_LENGTH}
            value={text} onChange={(e) => setText(e.target.value)}
            className="mt-1 min-h-18 w-full rounded-md border border-border-default bg-bg-surface p-2.5 text-sm text-fg-default" />
        </div>
      )}
      <div>
        <button type="submit" disabled={pending || !enough} aria-label={`Publică ${label}`}
          className="rounded-md bg-brand-primary-fixed px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50">
          Publică
        </button>
      </div>
      {state.error && <p role="alert" className="text-xs text-finance-critical">{state.error}</p>}
      {state.success && <p role="status" className="text-xs text-finance-positive">{state.success}</p>}
    </form>
  );
}
