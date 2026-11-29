import { describe, expect, it } from 'vitest';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, parseUserId } from '../../src/lib/auth/account-rule';

describe('account limits (D-017)', () => {
  it('name at most 100 characters, email at most 254 (RFC 5321)', () => {
    expect(NAME_MAX_LENGTH).toBe(100);
    expect(EMAIL_MAX_LENGTH).toBe(254);
  });
});

describe('parseUserId (admin reset form)', () => {
  it('accepts a positive int4 id written in plain digits', () => {
    expect(parseUserId('7')).toBe(7);
    expect(parseUserId('2147483647')).toBe(2147483647);
  });

  it('refuses anything else instead of coercing it', () => {
    for (const bad of ['', ' 7 ', '0', '-1', '07', '0x10', '1e3', '7.0', '2147483648', '3000000000', 'abc', null, undefined]) {
      expect(parseUserId(bad)).toBeNull();
    }
  });
});
