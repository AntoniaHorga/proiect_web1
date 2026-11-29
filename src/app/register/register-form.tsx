'use client';
import { useActionState } from 'react';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from '../../lib/auth/account-rule';
import { MIN_PASSWORD_LENGTH } from '../../lib/auth/password-rule';
import { registerAction } from '../auth-actions';
import type { FormState } from '../auth-messages';
import { FormError, inputClass, labelClass, submitClass } from '../auth-shell';

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, {} as FormState);
  return (
    <form action={action}>
      <FormError message={state.error} />
      <div className="mb-4 flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="register-name">Nume complet</label>
        <input id="register-name" name="name" type="text" required maxLength={NAME_MAX_LENGTH} autoComplete="name" placeholder="Ion Popescu"
          defaultValue={state.values?.name} className={inputClass} />
      </div>
      <div className="mb-4 flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="register-email">Adresă de Email</label>
        <input id="register-email" name="email" type="email" required maxLength={EMAIL_MAX_LENGTH} autoComplete="email" placeholder="exemplu@domeniu.ro"
          defaultValue={state.values?.email} className={inputClass} />
      </div>
      <div className="mb-4 flex flex-col gap-1.5">
        <label className={labelClass} htmlFor="register-password">Parolă (minim {MIN_PASSWORD_LENGTH} caractere)</label>
        <input id="register-password" name="password" type="password" required minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password" placeholder="••••••••" className={inputClass} />
      </div>
      <button type="submit" disabled={pending} className={submitClass}>Creează cont</button>
    </form>
  );
}
