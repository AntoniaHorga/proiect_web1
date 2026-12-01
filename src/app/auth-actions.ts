'use server';
// Login, registration and logout (D-006, D-017).
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from '../lib/auth/account-rule';
import { safeNextPath } from '../lib/auth/next-path';
import { PasswordPolicyError } from '../lib/auth/password';
import { deleteSession, SESSION_COOKIE, startSession } from '../lib/auth/session';
import { authenticate, RegistrationError, registerUser } from '../lib/auth/users';
import { getDb } from '../server/db';
import { type FormState, passwordMessage } from './auth-messages';


const field = (formData: FormData, name: string) => String(formData.get(name) ?? '');

const REGISTRATION_MESSAGES: Record<RegistrationError['code'], string> = {
  email_taken: 'Există deja un cont cu acest email.',
  email_invalid: 'Adresa de email nu este validă.',
  name_required: 'Numele este obligatoriu.',
  name_too_long: `Numele poate avea cel mult ${NAME_MAX_LENGTH} de caractere.`,
  email_too_long: `Adresa de email poate avea cel mult ${EMAIL_MAX_LENGTH} de caractere.`,
};

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, 'email');
  const user = await authenticate(getDb(), email, field(formData, 'password'));
  // The same message for an unknown email and a wrong password.
  if (!user) return { error: 'Email sau parolă greșită.', values: { email } };

  const store = await cookies();
  const { token, expiresAt } = await startSession(getDb(), user.id, store.get(SESSION_COOKIE)?.value ?? null);
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
  redirect(safeNextPath(formData.get('next')));
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { name: field(formData, 'name'), email: field(formData, 'email') };
  try {
    await registerUser(getDb(), { ...values, password: field(formData, 'password') });
  } catch (error) {
    if (error instanceof RegistrationError) return { error: REGISTRATION_MESSAGES[error.code], values };
    if (error instanceof PasswordPolicyError) return { error: passwordMessage(error.code), values };
    throw error;
  }
  redirect('/login?registered=1');
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(getDb(), token);
  store.delete(SESSION_COOKIE);
  redirect('/');
}
