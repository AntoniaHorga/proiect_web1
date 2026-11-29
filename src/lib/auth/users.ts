// Accounts (D-006, D-013, D-017). Functions take `Db | Tx`, so tests can roll back (PATTERN-003).
import { asc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client';
import { sessions, users } from '../../db/schema';
import type { Role } from './authorize';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from './account-rule';
import { checkPassword, hashPassword, verifyPassword } from './password';
import type { SessionUser } from './session';

export class RegistrationError extends Error {
  constructor(readonly code: 'email_taken' | 'name_required' | 'name_too_long' | 'email_invalid' | 'email_too_long') {
    super(code);
    this.name = 'RegistrationError';
  }
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// Compared against when the email is unknown, so both failures take about the same time.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5x8RZGJpq/7lk5lJ9VYd0Gk7Y7nHeV.';

export async function registerUser(
  db: Db | Tx,
  input: { name: string; email: string; password: string },
  role: Role = 'user',
): Promise<{ id: number }> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  if (!name) throw new RegistrationError('name_required');
  if ([...name].length > NAME_MAX_LENGTH) throw new RegistrationError('name_too_long');
  if ([...email].length > EMAIL_MAX_LENGTH) throw new RegistrationError('email_too_long');
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new RegistrationError('email_invalid');
  const passwordHash = await hashPassword(input.password);
  try {
    // A savepoint inside a transaction: a refused insert leaves the caller's transaction usable.
    return await db.transaction(async (tx) => {
      const [row] = await tx.insert(users).values({ name, email, passwordHash, role }).returning({ id: users.id });
      return row!;
    });
  } catch (error) {
    const cause = (error as { cause?: { constraint?: string } }).cause;
    if ((cause?.constraint ?? (error as { constraint?: string }).constraint) === 'users_email_key') {
      throw new RegistrationError('email_taken');
    }
    throw error;
  }
}

/** The user for a correct email and password; null for a wrong password and an unknown email alike. */
export async function authenticate(db: Db | Tx, email: string, password: string): Promise<SessionUser | null> {
  const [row] = await db.select().from(users).where(eq(users.email, normalizeEmail(email)));
  // bcrypt reads only 72 bytes: a longer password is refused, never cut (D-017). The compare
  // still runs, so a refusal takes as long as a wrong password.
  const tooLong = checkPassword(password) === 'too_long';
  const ok = await verifyPassword(password, row && !tooLong ? row.passwordHash : DUMMY_HASH);
  if (!row || !ok || tooLong) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role as Role };
}

/** D-013: the admin sets a new password; every session of that user ends. False if there is no such user. */
export async function resetPassword(db: Db | Tx, userId: number, newPassword: string): Promise<boolean> {
  const passwordHash = await hashPassword(newPassword);
  return db.transaction(async (tx) => {
    const updated = await tx.update(users).set({ passwordHash }).where(eq(users.id, userId)).returning({ id: users.id });
    if (updated.length === 0) return false;
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    return true;
  });
}

/** The first admin, from environment variables. An existing account is never changed. */
export async function seedAdmin(
  db: Db | Tx,
  admin: { email: string; password: string; name: string },
): Promise<'created' | 'exists'> {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizeEmail(admin.email)));
  if (existing) return 'exists';
  await registerUser(db, admin, 'admin');
  return 'created';
}

export function listUsers(db: Db | Tx) {
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.createdAt), asc(users.id));
}
