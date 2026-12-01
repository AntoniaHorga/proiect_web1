// Users and sessions on a real PostgreSQL 16 (D-006, D-013, D-017). Every test rolls back.
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Tx } from '../../src/db/client';
import { sessions, users } from '../../src/db/schema';
import { PasswordPolicyError } from '../../src/lib/auth/password';
import { createSession, deleteSession, getSessionUser, hashToken, SESSION_DAYS, startSession } from '../../src/lib/auth/session';
import {
  authenticate,
  RegistrationError,
  registerUser,
  resetPassword,
  seedAdmin,
} from '../../src/lib/auth/users';
import { connectTestDb, expectRefused } from './helpers';

const { db, pool, inRollback } = connectTestDb();

const countUsers = async () => (await db.select({ n: sql<number>`count(*)::int` }).from(users))[0]!.n;
let usersBefore = 0;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
  usersBefore = await countUsers();
});

afterAll(async () => {
  expect(await countUsers()).toBe(usersBefore);
  await pool.end();
});

const ion = { name: 'Ion Popescu', email: 'Ion.Popescu@Exemplu.ro', password: 'parola-ion-1' };
const register = (tx: Tx, overrides: Partial<typeof ion> = {}) => registerUser(tx, { ...ion, ...overrides });

describe('registerUser', () => {
  it('stores the email in lowercase, the role user and only a bcrypt hash', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const [row] = await tx.select().from(users).where(eq(users.id, id));
      expect(row).toMatchObject({ email: 'ion.popescu@exemplu.ro', name: 'Ion Popescu', role: 'user' });
      expect(row!.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    });
  });

  it('refuses the same email in another case', async () => {
    await inRollback(async (tx) => {
      await register(tx);
      await expect(register(tx, { email: 'ION.POPESCU@exemplu.ro' })).rejects.toMatchObject({ code: 'email_taken' });
      await expect(register(tx, { email: 'ion.popescu@exemplu.ro' })).rejects.toBeInstanceOf(RegistrationError);
    });
  });

  it('accepts a name of 100 characters and an email of 254, refuses one more (D-017)', async () => {
    const email254 = `${'a'.repeat(64)}@${'b'.repeat(186)}.ro`;
    expect(email254).toHaveLength(254);
    await inRollback(async (tx) => {
      await register(tx, { name: 'ă'.repeat(100), email: email254 });
      await expect(register(tx, { name: 'ă'.repeat(101), email: 'n101@exemplu.ro' })).rejects.toMatchObject({ code: 'name_too_long' });
      await expect(register(tx, { email: `x${email254}` })).rejects.toMatchObject({ code: 'email_too_long' });
    });
  });

  it('refuses an empty name and a password outside the policy', async () => {
    await inRollback(async (tx) => {
      await expect(register(tx, { name: '   ' })).rejects.toMatchObject({ code: 'name_required' });
      await expect(register(tx, { password: 'scurta' })).rejects.toBeInstanceOf(PasswordPolicyError);
    });
  });
});

describe('users constraints', () => {
  const row = (overrides: Partial<typeof users.$inferInsert> = {}) => ({
    email: 'x@exemplu.ro',
    name: 'X',
    passwordHash: 'not-a-real-hash',
    ...overrides,
  });

  it('refuses an email that is not lowercase', async () => {
    await inRollback(async (tx) => {
      await expectRefused(tx, (sp) => sp.insert(users).values(row({ email: 'X@exemplu.ro' })), 'users_email_lowercase_check');
    });
  });

  it('refuses a name over 100 characters and an email over 254', async () => {
    await inRollback(async (tx) => {
      await expectRefused(tx, (sp) => sp.insert(users).values(row({ name: 'n'.repeat(101) })), 'users_name_length_check');
      await expectRefused(
        tx,
        (sp) => sp.insert(users).values(row({ email: `${'a'.repeat(64)}@${'b'.repeat(187)}.ro` })),
        'users_email_length_check',
      );
    });
  });

  it('accepts only the roles user and admin', async () => {
    await inRollback(async (tx) => {
      await expectRefused(tx, (sp) => sp.insert(users).values(row({ role: 'visitor' })), 'users_role_check');
      await expectRefused(tx, (sp) => sp.insert(users).values(row({ role: 'superadmin' })), 'users_role_check');
      await tx.insert(users).values(row({ role: 'admin' }));
    });
  });
});

describe('authenticate', () => {
  it('returns the user for the right password, whatever the email case', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      expect(await authenticate(tx, ' ION.popescu@exemplu.ro ', ion.password)).toMatchObject({ id, role: 'user' });
    });
  });

  it('returns null both for a wrong password and for an unknown email', async () => {
    await inRollback(async (tx) => {
      await register(tx);
      expect(await authenticate(tx, ion.email, 'parola-gresita')).toBeNull();
      expect(await authenticate(tx, 'nimeni@exemplu.ro', ion.password)).toBeNull();
    });
  });
});

describe('authenticate and the 72-byte limit (D-017: refused, never cut)', () => {
  it('refuses a login password longer than 72 bytes even if its first 72 bytes match', async () => {
    await inRollback(async (tx) => {
      const password = 'a'.repeat(72);
      const { id } = await register(tx, { password });
      expect(await authenticate(tx, ion.email, password)).toMatchObject({ id });
      expect(await authenticate(tx, ion.email, `${password}ZZZ`)).toBeNull();
    });
  });
});

describe('sessions', () => {
  it('stores only the sha256 of the token and expires 7 days after login', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const now = new Date('2026-11-29T10:00:00Z');
      const { token, expiresAt } = await createSession(tx, id, now);
      expect(SESSION_DAYS).toBe(7);
      expect(expiresAt.toISOString()).toBe('2026-12-06T10:00:00.000Z');
      const stored = await tx.select().from(sessions).where(eq(sessions.userId, id));
      expect(stored).toHaveLength(1);
      expect(stored[0]!.tokenHash).toBe(hashToken(token));
      expect(stored[0]!.tokenHash).not.toBe(token);
    });
  });

  it('finds the user for a valid token and nothing for an expired or unknown one', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const now = new Date('2026-11-29T10:00:00Z');
      const { token } = await createSession(tx, id, now);
      expect(await getSessionUser(tx, token, new Date('2026-12-06T09:59:59Z'))).toMatchObject({ id, name: ion.name });
      expect(await getSessionUser(tx, token, new Date('2026-12-06T10:00:00Z'))).toBeNull();
      expect(await getSessionUser(tx, 'necunoscut', now)).toBeNull();
    });
  });

  it('logout deletes the session', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const { token } = await createSession(tx, id);
      await deleteSession(tx, token);
      expect(await getSessionUser(tx, token)).toBeNull();
    });
  });
});

describe('startSession at login (D-030, review #17)', () => {
  it('deletes every expired session and the old session of this browser, keeps the other valid ones', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const other = await register(tx, { email: 'maria@exemplu.ro', name: 'Maria' });
      const now = new Date('2026-12-10T10:00:00Z');
      const expired = await createSession(tx, other.id, new Date('2026-11-01T10:00:00Z'));
      const otherValid = await createSession(tx, other.id, new Date('2026-12-09T10:00:00Z'));
      const sameUserOtherDevice = await createSession(tx, id, new Date('2026-12-09T10:00:00Z'));
      const previous = await createSession(tx, id, new Date('2026-12-09T11:00:00Z'));

      const started = await startSession(tx, id, previous.token, now);

      const left = (await tx.select({ h: sessions.tokenHash }).from(sessions)).map((r) => r.h);
      expect(left).not.toContain(hashToken(expired.token));
      expect(left).not.toContain(hashToken(previous.token));
      expect(left).toContain(hashToken(otherValid.token));
      expect(left).toContain(hashToken(sameUserOtherDevice.token));
      expect(left).toContain(hashToken(started.token));
      expect(await getSessionUser(tx, started.token, now)).toMatchObject({ id });
    });
  });

  it('works without a previous cookie', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const started = await startSession(tx, id, null);
      expect(await getSessionUser(tx, started.token)).toMatchObject({ id });
    });
  });
});

describe('resetPassword (D-013)', () => {
  it('changes the password and ends every session of that user only', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const other = await register(tx, { email: 'maria@exemplu.ro', name: 'Maria' });
      const s1 = await createSession(tx, id);
      const s2 = await createSession(tx, id);
      const sOther = await createSession(tx, other.id);

      expect(await resetPassword(tx, id, 'parola-noua-1')).toBe(true);

      expect(await getSessionUser(tx, s1.token)).toBeNull();
      expect(await getSessionUser(tx, s2.token)).toBeNull();
      expect(await getSessionUser(tx, sOther.token)).toMatchObject({ id: other.id });
      expect(await authenticate(tx, ion.email, ion.password)).toBeNull();
      expect(await authenticate(tx, ion.email, 'parola-noua-1')).toMatchObject({ id });
    });
  });

  it('refuses a password outside the policy and changes nothing', async () => {
    await inRollback(async (tx) => {
      const { id } = await register(tx);
      const s = await createSession(tx, id);
      await expect(resetPassword(tx, id, 'scurta')).rejects.toBeInstanceOf(PasswordPolicyError);
      expect(await getSessionUser(tx, s.token)).toMatchObject({ id });
      expect(await authenticate(tx, ion.email, ion.password)).toMatchObject({ id });
    });
  });

  it('returns false for an unknown user', async () => {
    await inRollback(async (tx) => {
      expect(await resetPassword(tx, 2_000_000_000, 'parola-noua-1')).toBe(false);
    });
  });
});

describe('seedAdmin', () => {
  it('creates the admin once and leaves an existing account unchanged', async () => {
    await inRollback(async (tx) => {
      const admin = { email: 'Admin@Exemplu.ro', password: 'parola-admin-1', name: 'Administrator' };
      expect(await seedAdmin(tx, admin)).toBe('created');
      expect(await seedAdmin(tx, { ...admin, password: 'alta-parola-2' })).toBe('exists');
      expect(await authenticate(tx, admin.email, admin.password)).toMatchObject({ role: 'admin' });
      expect(await authenticate(tx, admin.email, 'alta-parola-2')).toBeNull();
    });
  });
});
