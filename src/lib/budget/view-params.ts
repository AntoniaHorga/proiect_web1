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

// DS-002 (Q-006): the explorer's view and path. Functional: Domeniu → Capitol → Subcapitol →
// Paragraf; economic: Capitol → Titlu → Articol, with the Funcționare/Investiții filter.
export type ExplorerView = 'functional' | 'economic';
export type SectionFilter = 'functionare' | 'investitii';
export interface ExplorerParams {
  an: number | null;
  view: ExplorerView;
  domeniu: string | null;
  /** A node with children: a chapter or a subchapter (functional), a chapter (economic). */
  cod: string | null;
  /** Economic view: a titlu of the chapter. */
  titlu: string | null;
  sectiune: SectionFilter | null;
  /** The selected child of the current level (a domain key or a code). */
  sel: string | null;
}

const DOMAIN_KEY = /^[a-z_]{1,40}$/;
const FUNCTIONAL_NODE = /^\d{2}\.\d{2}(\.\d{2})?$/;
const CHAPTER = /^\d{2}\.\d{2}$/;
const TITLU = /^\d{2}$/;
const SELECTION = /^([a-z_]{1,40}|\d{2}(\.\d{2}){0,3})$/;

/** A single string matching `re`, or null when missing; undefined when malformed. */
function readMatch(p: Param, re: RegExp): string | null | undefined {
  if (p === null || p === undefined) return null;
  return typeof p === 'string' && re.test(p) ? p : undefined;
}

/**
 * Reads the explorer's URL. `get` returns a search parameter (Next.js page props or
 * URLSearchParams). A value that is malformed or does not belong to the view names its parameter.
 */
export function readExplorerParams(get: (name: string) => Param): { ok: true; value: ExplorerParams } | { ok: false; parametru: string } {
  const fail = (parametru: string) => ({ ok: false as const, parametru });
  const an = readYear(get('an'));
  if (!an.ok) return fail('an');
  const view = readChoice<ExplorerView>(get('view'), ['functional', 'economic'], 'functional');
  if (!view.ok) return fail('view');
  const functional = view.value === 'functional';
  const domeniu = readMatch(get('domeniu'), DOMAIN_KEY);
  if (domeniu === undefined || (!functional && domeniu !== null)) return fail('domeniu');
  const cod = readMatch(get('cod'), functional ? FUNCTIONAL_NODE : CHAPTER);
  // Functional: a chapter needs its domain (70.02 belongs to two domains, D-009).
  if (cod === undefined || (functional && cod !== null && domeniu === null)) return fail('cod');
  const titlu = readMatch(get('titlu'), TITLU);
  if (titlu === undefined || (titlu !== null && (functional || cod === null))) return fail('titlu');
  const sectiune = readMatch(get('sectiune'), /^(functionare|investitii)$/);
  if (sectiune === undefined || (functional && sectiune !== null)) return fail('sectiune');
  const sel = readMatch(get('sel'), SELECTION);
  if (sel === undefined) return fail('sel');
  return {
    ok: true,
    value: { an: an.value, view: view.value, domeniu, cod, titlu, sectiune: sectiune as SectionFilter | null, sel },
  };
}

/** DS-003 (D-021): the search query, trimmed, 3 to 100 characters; missing is null. */
export function readQuery(p: Param): Parsed<string | null> {
  if (p === null || p === undefined) return { ok: true, value: null };
  if (typeof p !== 'string') return { ok: false };
  const q = p.trim().normalize('NFC');
  return q.length >= 3 && q.length <= 100 ? { ok: true, value: q } : { ok: false };
}
