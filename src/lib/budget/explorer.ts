// DS-002 (Q-006): the explorer's current level, built from the SQL rollup rows (one per node,
// amounts and rates computed in SQL, D-011). Shares are exact bigint ratios of two amounts SQL
// returned (D-011 owner note). "Vezi detaliile" skips levels with a single child.
import { NECATEGORISIT } from './taxonomy';
import type { ExplorerParams, ExplorerView } from './view-params';
import { displayName } from './display-name';

/** One node of the rollup: its keys from the root (domain/chapter/subchapter/paragraph or chapter/titlu/articol). */
export interface ExplorerRow {
  keys: string[];
  denumire: string;
  /** Colour key: a domain key, or functionare / investitii for titluri and articole. */
  culoare: string;
  aprobat: bigint;
  realizat: bigint;
  rataExecutie: number | null;
}

export type Level = 'domeniu' | 'capitol' | 'subcapitol' | 'paragraf' | 'titlu' | 'articol';
const LEVELS: Record<ExplorerView, Level[]> = {
  functional: ['domeniu', 'capitol', 'subcapitol', 'paragraf'],
  economic: ['capitol', 'titlu', 'articol'],
};

/** The path part of a selection: which node's children are shown. */
export interface ExplorerPath {
  domeniu: string | null;
  cod: string | null;
  titlu: string | null;
}

export interface ExplorerChild {
  cheie: string;
  /** The budget code; null for a domain. */
  cod: string | null;
  denumire: string;
  /** The small tag on the tile and the panel header, e.g. "Domeniu · 65.02, 67.02", "Titlul 20 · Funcționare". */
  eticheta: string;
  culoare: string;
  aprobat: bigint;
  realizat: bigint;
  rataExecutie: number | null;
  /** Share of the level's payments, basis points; null when either is not positive. */
  pondere: number | null;
  /** Share of the year's payments, basis points. */
  ponderePlati: number | null;
  /** Taxonomy notes (D-009) of the chapters in this node. */
  note: string[];
  /** Where "Vezi detaliile" leads (single-child levels skipped); null when there is nothing below. */
  detalii: ExplorerPath | null;
  /** The only detail line below, when the chain of single children ends on one line. */
  linieUnica: { cod: string; denumire: string } | null;
  /** The level "Vezi detaliile" opens: its name, how many children, the two largest. */
  subnivel: { nivel: Level; numar: number; primele: { cod: string | null; denumire: string }[] } | null;
}

export interface ExplorerLevel {
  /** The level of the children. */
  nivel: Level;
  cale: { nivel: Level | null; cod: string | null; denumire: string; selectie: ExplorerPath }[];
  total: { aprobat: bigint; realizat: bigint; rataExecutie: number | null };
  copii: ExplorerChild[];
}

const join = (keys: string[]) => keys.join('|');

const LEVEL_LABEL: Record<Level, string> = {
  domeniu: 'Domeniu',
  capitol: 'Capitol',
  subcapitol: 'Subcapitol',
  paragraf: 'Paragraf',
  titlu: 'Titlul',
  articol: 'Articol',
};
const LEVEL_PLURAL: Record<Level, string> = {
  domeniu: 'domenii',
  capitol: 'capitole',
  subcapitol: 'subcapitole',
  paragraf: 'paragrafe',
  titlu: 'titluri',
  articol: 'articole',
};
const SECTION_LABEL: Record<string, string> = { functionare: 'Funcționare', investitii: 'Investiții' };

/** The panel header's short description: what "Vezi detaliile" opens, from the data only. */
export function describeNode(c: Pick<ExplorerChild, 'linieUnica' | 'subnivel'>, an: number): string {
  if (c.linieUnica) return `Un singur rând de detaliu: ${c.linieUnica.cod} ${displayName(c.linieUnica.denumire)}.`;
  if (!c.subnivel) return `Linie de detaliu din fișierul oficial de cheltuieli ${an}.`;
  const names = c.subnivel.primele.map((p) => (p.cod ? `${p.cod} ${displayName(p.denumire)}` : displayName(p.denumire))).join('; ');
  const more = c.subnivel.numar - c.subnivel.primele.length;
  return `Cuprinde ${c.subnivel.numar} ${LEVEL_PLURAL[c.subnivel.nivel]}: ${names}${more > 0 ? ` și încă ${more}` : ''}.`;
}

/** Exact a / b in basis points, rounded half up; null when either is not positive. */
function share(a: bigint, b: bigint): number | null {
  if (a <= 0n || b <= 0n) return null;
  return Number((a * 20000n + b) / (2n * b));
}

/** Largest payments first, Necategorisit last, then by key. */
const order = (a: ExplorerRow, b: ExplorerRow) =>
  Number(a.keys.at(-1) === NECATEGORISIT) - Number(b.keys.at(-1) === NECATEGORISIT) ||
  (b.realizat > a.realizat ? 1 : b.realizat < a.realizat ? -1 : 0) ||
  a.keys.at(-1)!.localeCompare(b.keys.at(-1)!);

export function nodeKeys(view: ExplorerView, path: ExplorerPath): string[] {
  if (view === 'economic') return [path.cod, path.titlu].filter((k): k is string => k !== null);
  if (path.domeniu === null) return [];
  if (path.cod === null) return [path.domeniu];
  const parts = path.cod.split('.');
  const codes = [];
  for (let i = 2; i <= parts.length; i += 1) codes.push(parts.slice(0, i).join('.'));
  return [path.domeniu, ...codes];
}

export function pathOf(view: ExplorerView, keys: string[]): ExplorerPath {
  if (view === 'economic') return { domeniu: null, cod: keys[0] ?? null, titlu: keys[1] ?? null };
  return { domeniu: keys[0] ?? null, cod: keys.length >= 2 ? keys.at(-1)! : null, titlu: null };
}

const codeOf = (view: ExplorerView, keys: string[]) => (view === 'functional' && keys.length < 2 ? null : (keys.at(-1) ?? null));

export function buildExplorer(
  view: ExplorerView,
  rows: ExplorerRow[],
  path: ExplorerPath,
  options: { yearTotal: bigint; notesByChapter: Map<string, string[]> },
): ExplorerLevel | null {
  const byKeys = new Map(rows.map((r) => [join(r.keys), r]));
  const children = new Map<string, ExplorerRow[]>();
  for (const r of rows) {
    if (r.keys.length === 0) continue;
    const parent = join(r.keys.slice(0, -1));
    children.set(parent, [...(children.get(parent) ?? []), r]);
  }
  const kids = (keys: string[]) => (children.get(join(keys)) ?? []).slice().sort(order);

  const keys = nodeKeys(view, path);
  const node = byKeys.get(join(keys));
  const level = kids(keys);
  if (!node || level.length === 0) return null;

  /** Chapters of a node: its own (functional chapter and below), or those of a domain's children. */
  const chapters = (k: string[]): string[] => (view !== 'functional' ? [] : k.length >= 2 ? [k[1]!] : kids(k).map((c) => c.keys[1]!));
  const notesOf = (k: string[]) => [...new Set(chapters(k).flatMap((c) => options.notesByChapter.get(c) ?? []))];

  const drill = (child: ExplorerRow): Pick<ExplorerChild, 'detalii' | 'linieUnica' | 'subnivel'> => {
    let current = child;
    let below = kids(current.keys);
    while (below.length === 1) {
      const only = below[0]!;
      const next = kids(only.keys);
      if (next.length === 0) return { detalii: null, linieUnica: { cod: codeOf(view, only.keys) ?? only.denumire, denumire: only.denumire }, subnivel: null };
      current = only;
      below = next;
    }
    if (below.length === 0) return { detalii: null, linieUnica: null, subnivel: null };
    return {
      detalii: pathOf(view, current.keys),
      linieUnica: null,
      subnivel: {
        nivel: LEVELS[view][current.keys.length]!,
        numar: below.length,
        primele: below.slice(0, 2).map((b) => ({ cod: codeOf(view, b.keys), denumire: b.denumire })),
      },
    };
  };

  const childLevel = LEVELS[view][keys.length]!;
  const tag = (c: ExplorerRow): string => {
    const code = c.keys.at(-1)!;
    if (childLevel === 'domeniu') return `Domeniu · ${[...chapters(c.keys)].sort().join(', ')}`;
    const section = view === 'economic' && childLevel !== 'capitol' ? SECTION_LABEL[c.culoare] : undefined;
    return `${LEVEL_LABEL[childLevel]} ${code}${section ? ` · ${section}` : ''}`;
  };

  return {
    nivel: childLevel,
    cale: [...Array(keys.length + 1).keys()].map((i) => {
      const k = keys.slice(0, i);
      return {
        nivel: i === 0 ? null : LEVELS[view][i - 1]!,
        cod: codeOf(view, k),
        denumire: i === 0 ? 'Toate cheltuielile' : byKeys.get(join(k))!.denumire,
        selectie: pathOf(view, k),
      };
    }),
    total: { aprobat: node.aprobat, realizat: node.realizat, rataExecutie: node.rataExecutie },
    copii: level.map((c) => ({
      cheie: c.keys.at(-1)!,
      cod: codeOf(view, c.keys),
      denumire: c.denumire,
      eticheta: tag(c),
      culoare: c.culoare,
      aprobat: c.aprobat,
      realizat: c.realizat,
      rataExecutie: c.rataExecutie,
      pondere: share(c.realizat, node.realizat),
      ponderePlati: share(c.realizat, options.yearTotal),
      note: notesOf(c.keys),
      ...drill(c),
    })),
  };
}

/** The explorer URL of a selection (PATTERN-004): only the parameters of the view, in a stable order. */
export function explorerHref(s: Omit<ExplorerParams, 'sel' | 'an'> & { an: number | null; sel?: string | null }): string {
  const p = new URLSearchParams();
  if (s.an !== null) p.set('an', String(s.an));
  if (s.view === 'economic') p.set('view', 'economic');
  if (s.domeniu) p.set('domeniu', s.domeniu);
  if (s.cod) p.set('cod', s.cod);
  if (s.titlu) p.set('titlu', s.titlu);
  if (s.sectiune) p.set('sectiune', s.sectiune);
  if (s.sel) p.set('sel', s.sel);
  const q = p.toString();
  return q ? `/explorator?${q}` : '/explorator';
}

/** C-005: the CSV of the same selection. */
export const explorerCsvHref = (s: Parameters<typeof explorerHref>[0]) => explorerHref({ ...s, sel: null }).replace('/explorator', '/api/explorator/csv');

/** What the page shows: the requested level, the root after a missing level, or nothing (a filter that matches no line). */
export type ExplorerOutcome = 'ok' | 'missing' | 'empty';

/**
 * The selection the filter bar builds its links from (review of PR #11): always the year the query
 * resolved; the root when the requested level was not shown; no CSV when there is nothing to export.
 */
export function filterBarState(
  requested: Omit<ExplorerParams, 'sel'>,
  an: number,
  outcome: ExplorerOutcome,
): { selection: Omit<ExplorerParams, 'sel'> & { an: number }; csvHref: string | null } {
  const selection = outcome === 'ok' ? { ...requested, an } : { ...requested, an, domeniu: null, cod: null, titlu: null };
  return { selection, csvHref: outcome === 'empty' ? null : explorerCsvHref(selection) };
}
