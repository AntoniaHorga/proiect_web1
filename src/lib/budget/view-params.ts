// View state read from the URL (PATTERN-004): the same rules for the pages and the data API.
export type ComparisonAxis = 'domeniu' | 'sectiune' | 'sursa' | 'capitol';
export type ComparisonUnit = 'lei' | 'per-locuitor';

/** A search parameter as Next.js pages (string | string[]) or URLSearchParams (string | null) give it. */
type Param = string | string[] | null | undefined;
export type Parsed<T> = { ok: true; value: T } | { ok: false };

export const AXES: readonly ComparisonAxis[] = ['domeniu', 'sectiune', 'sursa', 'capitol'];
const UNITS: readonly ComparisonUnit[] = ['lei', 'per-locuitor'];

/** `an`: four digits; missing means the default year (null, D-019). */
export function readYear(p: Param): Parsed<number | null> {
  if (p === null || p === undefined) return { ok: true, value: null };
  if (typeof p !== 'string' || !/^\d{4}$/.test(p)) return { ok: false };
  return { ok: true, value: Number(p) };
}

function readChoice<T extends string>(p: Param, choices: readonly T[], fallback: T): Parsed<T> {
  if (p === null || p === undefined) return { ok: true, value: fallback };
  return typeof p === 'string' && (choices as readonly string[]).includes(p) ? { ok: true, value: p as T } : { ok: false };
}

export const readAxis = (p: Param) => readChoice(p, AXES, 'domeniu');
export const readUnit = (p: Param) => readChoice(p, UNITS, 'lei');
