// Sessions (D-017): a random token in the cookie, only its sha256 in the database.
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lte, or } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client';
import { sessions, users } from '../../db/schema';
import type { Role } from './authorize';

export const SESSION_DAYS = 7;
export const SESSION_COOKIE = 'session';

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Fixed expiry: SESSION_DAYS after login. */
export async function createSession(db: Db | Tx, userId: number, now = new Date()) {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, createdAt: now, expiresAt });
  return { token, expiresAt };
}

/**
 * Login (D-030): deletes every expired session and the session of the cookie already in this
 * browser, then creates the new one. Other valid sessions of the account stay (other devices).
 */
export async function startSession(db: Db | Tx, userId: number, previousToken: string | null, now = new Date()) {
  const expired = lte(sessions.expiresAt, now);
  await db.delete(sessions).where(previousToken ? or(expired, eq(sessions.tokenHash, hashToken(previousToken))) : expired);
  return createSession(db, userId, now);
}

export async function getSessionUser(db: Db | Tx, token: string, now = new Date()): Promise<SessionUser | null> {
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)));
  return row ? { ...row, role: row.role as Role } : null;
}

export async function deleteSession(db: Db | Tx, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
