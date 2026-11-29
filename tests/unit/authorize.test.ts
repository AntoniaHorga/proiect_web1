import { describe, expect, it } from 'vitest';
import { authorize } from '../../src/lib/auth/authorize';

describe('authorize (roles visitor, user, admin; D-017)', () => {
  const visitor = null;
  const user = { role: 'user' } as const;
  const admin = { role: 'admin' } as const;

  it.each([
    ['visitor', 'user', 'login', visitor],
    ['visitor', 'admin', 'login', visitor],
    ['user', 'user', 'ok', user],
    ['user', 'admin', 'forbidden', user],
    ['admin', 'user', 'ok', admin],
    ['admin', 'admin', 'ok', admin],
  ] as const)('%s on a %s page → %s', (_name, required, expected, who) => {
    expect(authorize(who, required)).toBe(expected);
  });
});
