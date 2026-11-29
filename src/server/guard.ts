// Server-side route checks (D-017). Every protected page AND every Server Action calls
// requireRole itself: a layout does not protect the actions posted to it.
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { authorize, type Role } from '../lib/auth/authorize';
import { getSessionUser, SESSION_COOKIE, type SessionUser } from '../lib/auth/session';
import { getDb } from './db';

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(getDb(), token) : null;
});

/** A visitor goes to /login (back to `path` afterwards); a user without the role gets a 404. */
export async function requireRole(required: Role, path?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  const result = authorize(user, required);
  if (result === 'login') redirect(path ? `/login?next=${encodeURIComponent(path)}` : '/login');
  if (result === 'forbidden') notFound();
  return user!;
}
