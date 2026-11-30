'use client';
// D-025: one decision on one pending annotation; the form carries only the id and the decision.
import { useActionState } from 'react';
import type { FormState } from '../auth-messages';
import { moderateAnnotationAction } from './actions';

export function ModerationForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState(moderateAnnotationAction, {} as FormState);
  const button = 'rounded-md px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50';
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="decision" value="rejected" />
          <button type="submit" disabled={pending}
            className={`${button} border border-finance-critical bg-bg-surface text-finance-critical hover:bg-finance-critical hover:text-white`}>Respinge</button>
        </form>
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="decision" value="approved" />
          <button type="submit" disabled={pending} className={`${button} bg-finance-positive text-white`}>Aprobă public</button>
        </form>
      </div>
      {state.error && <p role="alert" className="text-xs text-finance-critical">{state.error}</p>}
    </div>
  );
}
