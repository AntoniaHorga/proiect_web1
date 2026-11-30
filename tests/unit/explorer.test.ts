// The explorer's levels (DS-002, Q-006): children of the current node from the SQL rollup rows,
// the drill-down that skips single-child levels, the shares and the taxonomy notes per chapter.
import { describe, expect, it } from 'vitest';
import { buildExplorer, describeNode, explorerHref, filterBarState, type ExplorerRow } from '../../src/lib/budget/explorer';
import { readableTextColor } from '../../src/lib/budget/contrast';

const LEI = 100n;
const row = (keys: string[], realizat: number, denumire = keys.at(-1) ?? 'Total', culoare = keys[0] ?? ''): ExplorerRow => ({
  keys,
  denumire,
  culoare,
  aprobat: BigInt(realizat * 2) * LEI,
  realizat: BigInt(realizat) * LEI,
  rataExecutie: 5000,
});

const FUNCTIONAL: ExplorerRow[] = [
  row([], 1000),
  row(['apa'], 150, 'Apă'),
  row(['apa', '70.02'], 50),
  row(['apa', '70.02', '70.02.05'], 50),
  row(['apa', '70.02', '70.02.05', '70.02.05.01'], 50, 'Alimentare cu apa'),
  row(['apa', '74.02'], 100),
  row(['apa', '74.02', '74.02.05'], 60),
  row(['apa', '74.02', '74.02.05', '74.02.05.01'], 60, 'Salubritate'),
  row(['apa', '74.02', '74.02.06'], 40),
  row(['iluminat'], 850, 'Iluminat'),
  row(['iluminat', '70.02'], 850),
  row(['iluminat', '70.02', '70.02.50'], 800, 'Alte servicii'),
  row(['iluminat', '70.02', '70.02.07'], 50, 'Gaze'),
  row(['iluminat', '70.02', '70.02.06'], 0, 'Iluminat public'),
  row(['necategorisit'], 0, 'Necategorisit'),
];
const NOTES = new Map([['70.02', ['Alimentarea cu apă (70.02.05) …']]]);
const options = { yearTotal: 1000n * LEI, notesByChapter: NOTES };
const at = (path: { domeniu?: string; cod?: string; titlu?: string }) =>
  buildExplorer('functional', FUNCTIONAL, { domeniu: null, cod: null, titlu: null, ...path }, options);

describe('buildExplorer: functional view', () => {
  it('lists the domains at the root, largest payments first, Necategorisit last', () => {
    const e = at({})!;
    expect(e.nivel).toBe('domeniu');
    expect(e.copii.map((c) => c.cheie)).toEqual(['iluminat', 'apa', 'necategorisit']);
    expect(e.total).toMatchObject({ realizat: 1000n * LEI });
    expect(e.cale).toEqual([{ nivel: null, cod: null, denumire: 'Toate cheltuielile', selectie: { domeniu: null, cod: null, titlu: null } }]);
  });

  it('gives each child its share of the level and of the year, and its colour key', () => {
    const iluminat = at({})!.copii[0]!;
    expect(iluminat).toMatchObject({ cod: null, denumire: 'Iluminat', culoare: 'iluminat', pondere: 8500, ponderePlati: 8500, rataExecutie: 5000 });
    expect(at({})!.copii[2]!.pondere).toBeNull(); // 0 lei: no share
  });

  it('skips a level with a single child: Iluminat drills straight into the subchapters of 70.02', () => {
    const iluminat = at({})!.copii[0]!;
    expect(iluminat.detalii).toEqual({ domeniu: 'iluminat', cod: '70.02', titlu: null });
    expect(iluminat.subnivel).toEqual({ nivel: 'subcapitol', numar: 3, primele: [{ cod: '70.02.50', denumire: 'Alte servicii' }, { cod: '70.02.07', denumire: 'Gaze' }] });
    expect(iluminat.linieUnica).toBeNull();
  });

  it('stops on a single detail line: 70.02 in Apă has one subchapter with one paragraph', () => {
    const c7002 = at({ domeniu: 'apa' })!.copii.find((c) => c.cheie === '70.02')!;
    expect(c7002.detalii).toBeNull();
    expect(c7002.linieUnica).toEqual({ cod: '70.02.05.01', denumire: 'Alimentare cu apa' });
  });

  it('marks a leaf as having nothing below it', () => {
    const leaf = at({ domeniu: 'apa', cod: '74.02' })!.copii.find((c) => c.cheie === '74.02.06')!;
    expect(leaf).toMatchObject({ detalii: null, linieUnica: null, subnivel: null, cod: '74.02.06' });
  });

  it('builds the breadcrumb from the path', () => {
    const e = at({ domeniu: 'apa', cod: '74.02' })!;
    expect(e.nivel).toBe('subcapitol');
    expect(e.cale.map((c) => [c.nivel, c.cod, c.denumire])).toEqual([
      [null, null, 'Toate cheltuielile'],
      ['domeniu', null, 'Apă'],
      ['capitol', '74.02', '74.02'],
    ]);
    expect(e.cale[2]!.selectie).toEqual({ domeniu: 'apa', cod: '74.02', titlu: null });
  });

  it('attaches the notes of a chapter to every node in it, and to the domains that hold it', () => {
    const root = at({})!;
    expect(root.copii.find((c) => c.cheie === 'apa')!.note).toEqual(['Alimentarea cu apă (70.02.05) …']);
    expect(root.copii.find((c) => c.cheie === 'iluminat')!.note).toHaveLength(1);
    const apa = at({ domeniu: 'apa' })!;
    expect(apa.copii.find((c) => c.cheie === '74.02')!.note).toEqual([]);
    expect(at({ domeniu: 'iluminat', cod: '70.02' })!.copii.every((c) => c.note.length === 1)).toBe(true);
  });

  it('keeps zero and negative lines among the children (they are shown only in the table)', () => {
    expect(at({ domeniu: 'iluminat', cod: '70.02' })!.copii.map((c) => c.cheie)).toEqual(['70.02.50', '70.02.07', '70.02.06']);
  });

  it('returns null for a node that does not exist or has no children', () => {
    expect(at({ domeniu: 'drumuri' })).toBeNull();
    expect(at({ domeniu: 'apa', cod: '74.02.06' })).toBeNull();
    expect(at({ domeniu: 'iluminat', cod: '74.02' })).toBeNull();
  });
});

describe('buildExplorer: economic view', () => {
  const rows: ExplorerRow[] = [
    row([], 300),
    row(['65.02'], 300, 'INVATAMANT', 'educatie_cultura'),
    row(['65.02', '20'], 200, 'TITLUL II', 'functionare'),
    row(['65.02', '20', '20.01'], 150, 'Bunuri', 'functionare'),
    row(['65.02', '20', '20.02'], 50, 'Reparatii', 'functionare'),
    row(['65.02', '71'], 100, 'TITLUL XV', 'investitii'),
    row(['65.02', '71', '71.01'], 100, 'Active fixe', 'investitii'),
  ];
  const at = (cod: string | null, titlu: string | null) => buildExplorer('economic', rows, { domeniu: null, cod, titlu }, options);

  it('goes Capitol → Titlu → Articol with the chapter and titlu in the selection', () => {
    expect(at(null, null)!.nivel).toBe('capitol');
    // A single chapter at the root is skipped too.
    expect(at(null, null)!.copii[0]!.detalii).toEqual({ domeniu: null, cod: '65.02', titlu: null });
    const titles = at('65.02', null)!;
    expect(titles.nivel).toBe('titlu');
    expect(titles.copii.map((c) => [c.cod, c.culoare])).toEqual([['20', 'functionare'], ['71', 'investitii']]);
    expect(titles.copii[0]!.detalii).toEqual({ domeniu: null, cod: '65.02', titlu: '20' });
    expect(titles.copii[1]!.linieUnica).toEqual({ cod: '71.01', denumire: 'Active fixe' });
    expect(at('65.02', '20')!.nivel).toBe('articol');
    expect(at('65.02', '20')!.cale.map((c) => c.denumire)).toEqual(['Toate cheltuielile', 'INVATAMANT', 'TITLUL II']);
  });

  it('has no taxonomy notes on economic nodes', () => {
    expect(at('65.02', null)!.copii.every((c) => c.note.length === 0)).toBe(true);
  });
});

describe('explorerHref (PATTERN-004)', () => {
  it('writes only the parameters of the view, in a stable order', () => {
    expect(explorerHref({ an: 2025, view: 'functional', domeniu: null, cod: null, titlu: null, sectiune: null })).toBe('/explorator?an=2025');
    expect(explorerHref({ an: 2025, view: 'functional', domeniu: 'apa', cod: '74.02', titlu: null, sectiune: null, sel: '74.02.05' })).toBe(
      '/explorator?an=2025&domeniu=apa&cod=74.02&sel=74.02.05',
    );
    expect(explorerHref({ an: 2024, view: 'economic', domeniu: null, cod: '65.02', titlu: '20', sectiune: 'investitii' })).toBe(
      '/explorator?an=2024&view=economic&cod=65.02&titlu=20&sectiune=investitii',
    );
  });
});

describe('readableTextColor (DESIGN.md contrast ≥ 4.5:1)', () => {
  it('keeps white where it reads, and uses the dark text elsewhere', () => {
    const pick = (fill: string) => readableTextColor(fill, '#FFFFFF', '#0F172A');
    expect(pick('#7C3AED')).toBe('#FFFFFF'); // Educație
    expect(pick('#2563EB')).toBe('#FFFFFF'); // Drumuri
    expect(pick('#D97706')).toBe('#0F172A'); // Iluminat
    expect(pick('#0D9488')).toBe('#0F172A'); // Apă
    expect(pick('#16A34A')).toBe('#0F172A'); // Agricultură
  });
});

describe('labels for the tiles and the panel header (DS-002)', () => {
  it('tags a domain with its chapters, a code with its level, a titlu with its section', () => {
    const root = at({})!;
    expect(root.copii.find((c) => c.cheie === 'apa')!.eticheta).toBe('Domeniu · 70.02, 74.02');
    expect(at({ domeniu: 'apa' })!.copii[0]!.eticheta).toBe('Capitol 74.02');
    expect(at({ domeniu: 'apa', cod: '74.02' })!.copii[0]!.eticheta).toBe('Subcapitol 74.02.05');
    const economic = buildExplorer(
      'economic',
      [row([], 100), row(['65.02'], 100, 'INVATAMANT', 'educatie_cultura'), row(['65.02', '71'], 100, 'TITLUL XV', 'investitii'), row(['65.02', '71', '71.01'], 100, 'Active fixe', 'investitii')],
      { domeniu: null, cod: '65.02', titlu: null },
      options,
    )!;
    expect(economic.copii[0]!.eticheta).toBe('Titlul 71 · Investiții');
  });

  it('describes what "Vezi detaliile" opens, from the data only', () => {
    const root = at({})!;
    expect(describeNode(root.copii.find((c) => c.cheie === 'iluminat')!, 2025)).toBe(
      'Cuprinde 3 subcapitole: 70.02.50 Alte servicii; 70.02.07 Gaze și încă 1.',
    );
    expect(describeNode(root.copii.find((c) => c.cheie === 'apa')!, 2025)).toBe('Cuprinde 2 capitole: 74.02 74.02; 70.02 70.02.');
    expect(describeNode(at({ domeniu: 'apa' })!.copii.find((c) => c.cheie === '70.02')!, 2025)).toBe(
      'Un singur rând de detaliu: 70.02.05.01 Alimentare cu apa.',
    );
    expect(describeNode(at({ domeniu: 'apa', cod: '74.02' })!.copii.find((c) => c.cheie === '74.02.06')!, 2025)).toBe(
      'Linie de detaliu din fișierul oficial de cheltuieli 2025.',
    );
  });
});

describe('filterBarState (review of PR #11, findings 1 and 2)', () => {
  const requested = { an: null, view: 'economic' as const, domeniu: null, cod: '65.02', titlu: '20', sectiune: 'investitii' as const };

  it('uses the year the query resolved, never 0, when the URL has no year', () => {
    const s = filterBarState(requested, 2025, 'empty');
    expect(s.selection.an).toBe(2025);
    expect(explorerHref(s.selection)).not.toContain('an=0');
  });

  it('on an empty result, starts every link from the root of the view and offers no CSV', () => {
    expect(filterBarState(requested, 2025, 'empty')).toEqual({
      selection: { an: 2025, view: 'economic', domeniu: null, cod: null, titlu: null, sectiune: 'investitii' },
      csvHref: null,
    });
  });

  it('after a missing level, links and the CSV follow the root that is shown', () => {
    expect(filterBarState(requested, 2024, 'missing')).toEqual({
      selection: { an: 2024, view: 'economic', domeniu: null, cod: null, titlu: null, sectiune: 'investitii' },
      csvHref: '/api/explorator/csv?an=2024&view=economic&sectiune=investitii',
    });
  });

  it('keeps the requested path and gives its CSV when the level exists', () => {
    expect(filterBarState(requested, 2025, 'ok').csvHref).toBe('/api/explorator/csv?an=2025&view=economic&cod=65.02&titlu=20&sectiune=investitii');
  });
});
