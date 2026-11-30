import { describe, expect, it } from 'vitest';
import { readAxis, readExplorerParams, readQuery, readUnit, readYear } from '../../src/lib/budget/view-params';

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

describe('readExplorerParams (DS-002, Q-006, PATTERN-004)', () => {
  const read = (q: Record<string, string>) => readExplorerParams((k) => q[k] ?? null);

  it('defaults to the functional view at the root', () => {
    expect(read({})).toEqual({
      ok: true,
      value: { an: null, view: 'functional', domeniu: null, cod: null, titlu: null, sectiune: null, sel: null },
    });
  });

  it('reads a functional path: domain, then a chapter or subchapter code', () => {
    expect(read({ an: '2025', domeniu: 'educatie_cultura', cod: '65.02.04', sel: '65.02.04.01' })).toEqual({
      ok: true,
      value: { an: 2025, view: 'functional', domeniu: 'educatie_cultura', cod: '65.02.04', titlu: null, sectiune: null, sel: '65.02.04.01' },
    });
  });

  it('reads an economic path: chapter, then titlu, with the Funcționare/Investiții filter', () => {
    expect(read({ view: 'economic', cod: '51.02', titlu: '20', sectiune: 'functionare', sel: '20.01' })).toEqual({
      ok: true,
      value: { an: null, view: 'economic', domeniu: null, cod: '51.02', titlu: '20', sectiune: 'functionare', sel: '20.01' },
    });
  });

  it('refuses malformed values and combinations that do not belong to the view', () => {
    const bad: Record<string, string>[] = [
      { view: 'tabel' },
      { an: '25' },
      { domeniu: 'Educatie' },
      { domeniu: 'educatie_cultura', cod: '65' },
      { domeniu: 'educatie_cultura', cod: '65.02.04.01' }, // a paragraph has no children: it is a sel, not a cod
      { cod: '65.02' }, // functional chapter without its domain (70.02 belongs to two domains)
      { titlu: '20' }, // titlu in the functional view
      { sectiune: 'investitii' }, // the section filter works only in the economic view (Q-006)
      { view: 'economic', domeniu: 'educatie_cultura' },
      { view: 'economic', titlu: '20' }, // titlu without its chapter
      { view: 'economic', cod: '65.02', titlu: '20.01' },
      { view: 'economic', sectiune: 'dezvoltare' },
      { sel: '<script>' },
    ];
    for (const q of bad) expect(read(q), JSON.stringify(q)).toEqual({ ok: false, parametru: expect.any(String) });
  });

  it('names the parameter that is wrong', () => {
    expect(read({ view: 'economic', titlu: '20' })).toEqual({ ok: false, parametru: 'titlu' });
    expect(read({ an: 'x' })).toEqual({ ok: false, parametru: 'an' });
  });
});

describe('readQuery (DS-003, D-021)', () => {
  it('trims the query and accepts 3 to 100 characters; missing is null', () => {
    expect(readQuery(undefined)).toEqual({ ok: true, value: null });
    expect(readQuery('  școală ')).toEqual({ ok: true, value: 'școală' });
    expect(readQuery('a'.repeat(100))).toEqual({ ok: true, value: 'a'.repeat(100) });
  });

  it('refuses shorter or longer queries and repeated parameters', () => {
    for (const bad of ['ab', '  ab  ', 'a'.repeat(101), ['apa', 'drum']]) expect(readQuery(bad)).toEqual({ ok: false });
  });
});
