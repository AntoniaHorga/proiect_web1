'use client';
import { useActionState } from 'react';
import { loginAction } from '../auth-actions';
import type { FormState } from '../auth-messages';
import { FormError, inputClass, labelClass, submitClass } from '../auth-shell';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, {} as FormState);
  return (
    <form action={action}>
      <FormError message={state.error} />
      <input type="hidden" name="next" value={next} />
      <div className="mb-4 flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="login-email">Adresă de Email</label>
        <input id="login-email" name="email" type="email" required autoComplete="email" placeholder="exemplu@domeniu.ro"
          defaultValue={state.values?.email} className={inputClass} />
      </div>
      <div className="mb-4 flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="login-password">Parolă</label>
        <input id="login-password" name="password" type="password" required autoComplete="current-password" placeholder="••••••••"
          className={inputClass} />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>Intră în cont</button>
    </form>
  );
}
