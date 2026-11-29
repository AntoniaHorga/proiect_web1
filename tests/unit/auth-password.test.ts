import { describe, expect, it } from 'vitest';
import {
  checkPassword,
  hashPassword,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  PasswordPolicyError,
  verifyPassword,
} from '../../src/lib/auth/password';
import { hashToken, newSessionToken } from '../../src/lib/auth/session';

describe('password policy (D-017)', () => {
  it('requires at least 8 characters', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(checkPassword('1234567')).toBe('too_short');
    expect(checkPassword('12345678')).toBeNull();
  });

  it('counts characters, not bytes, for the minimum', () => {
    // 8 characters, 16 bytes in UTF-8.
    expect(checkPassword('ăâîșțăâî')).toBeNull();
    expect(checkPassword('ăâîșțăâ')).toBe('too_short');
  });

  it('refuses more than 72 bytes in UTF-8 instead of cutting it (bcrypt limit)', () => {
    expect(MAX_PASSWORD_BYTES).toBe(72);
    expect(checkPassword('a'.repeat(72))).toBeNull();
    expect(checkPassword('a'.repeat(73))).toBe('too_long');
    // 37 characters, 74 bytes: diacritics count 2 bytes each.
    expect(checkPassword('ș'.repeat(37))).toBe('too_long');
  });

  it('hashPassword refuses a password outside the policy', async () => {
    await expect(hashPassword('short')).rejects.toBeInstanceOf(PasswordPolicyError);
    await expect(hashPassword('a'.repeat(73))).rejects.toMatchObject({ code: 'too_long' });
  });
});

describe('hashPassword / verifyPassword (D-006)', () => {
  it('verifies the right password and refuses a wrong one', async () => {
    const hash = await hashPassword('parola-sigura-1');
    expect(hash).not.toContain('parola-sigura-1');
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword('parola-sigura-1', hash)).toBe(true);
    expect(await verifyPassword('parola-sigura-2', hash)).toBe(false);
  });
});

describe('session tokens (D-017)', () => {
  it('creates 32 random bytes, base64url', () => {
    const a = newSessionToken();
    const b = newSessionToken();
    expect(a).not.toBe(b);
    expect(Buffer.from(a, 'base64url')).toHaveLength(32);
  });

  it('stores only a sha256 hex of the token', () => {
    const token = newSessionToken();
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toContain(token);
  });
});
