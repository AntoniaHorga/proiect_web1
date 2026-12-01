'use client';
import { useActionState } from 'react';
import { MIN_PASSWORD_LENGTH } from '../../lib/auth/password-rule';
import type { FormState } from '../auth-messages';
import { resetPasswordAction } from './actions';

export function ResetPasswordForm({ userId, userName }: { userId: number; userName: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, {} as FormState);
  const inputId = `reset-${userId}`;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <label className="sr-only" htmlFor={inputId}>Parolă nouă pentru {userName}</label>
      <input id={inputId} name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password"
        placeholder="••••••••"
        className="w-36 rounded-sm border border-border-default bg-bg-surface px-2 py-1.5 text-sm text-fg-default placeholder:text-fg-subtle" />
      <button type="submit" disabled={pending}
        className="rounded-md bg-brand-primary-fixed px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50">
        Resetează parola
      </button>
      {state.error && <p role="alert" className="w-full text-xs text-finance-critical">{state.error}</p>}
      {state.success && <p role="status" className="w-full text-xs text-finance-positive">{state.success}</p>}
    </form>
  );
}
