import { describe, expect, it } from 'vitest';
import { readAxis, readUnit, readYear } from '../../src/lib/budget/view-params';

describe('readYear (PATTERN-004)', () => {
  it('accepts a four-digit year and treats a missing one as the default (null)', () => {
    expect(readYear('2024')).toEqual({ ok: true, value: 2024 });
    expect(readYear(undefined)).toEqual({ ok: true, value: null });
    expect(readYear(null)).toEqual({ ok: true, value: null });
  });

  it('refuses anything else', () => {
    for (const bad of ['', '24', '20245', '2024a', ' 2024', '-202', '2024.0', ['2024', '2025']]) {
      expect(readYear(bad)).toEqual({ ok: false });
    }
  });
});

describe('readAxis', () => {
  it('defaults to domeniu and accepts the four axes', () => {
    expect(readAxis(undefined)).toEqual({ ok: true, value: 'domeniu' });
    for (const axis of ['domeniu', 'sectiune', 'sursa', 'capitol']) expect(readAxis(axis)).toEqual({ ok: true, value: axis });
  });

  it('refuses an unknown axis', () => {
    for (const bad of ['', 'Domeniu', 'titlu', ['sursa']]) expect(readAxis(bad)).toEqual({ ok: false });
  });
});

describe('readUnit', () => {
  it('defaults to lei and accepts per-locuitor', () => {
    expect(readUnit(null)).toEqual({ ok: true, value: 'lei' });
    expect(readUnit('per-locuitor')).toEqual({ ok: true, value: 'per-locuitor' });
  });

  it('refuses an unknown unit (IPC is out of scope, Q-002)', () => {
    for (const bad of ['ipc', 'LEI', '']) expect(readUnit(bad)).toEqual({ ok: false });
  });
});
