// DS-005 „Cum am comparat anii” (D-009, D-018, D-026): sentences built from the published lines
// and the taxonomy mapping each one matched. The lines below are the real codes of the six files
// (local import, 2026-12-01), reduced to the ones the sentences depend on.
import { describe, expect, it } from 'vitest';
import { checksText, uncategorizedSentences, yearSentences, type TaxonomyLine } from '../../src/lib/budget/audit-texts';
import { WATER_NOTE } from '../../src/lib/budget/taxonomy';

const PNRR = 'Banii PNRR vin de la Uniunea Europeană prin bugetul de stat.';
const PNRR_2025 = `${PNRR} În 2025, PNRR este raportat și sub 43.02.49, pe lângă 42.02.88.`;
const FEADR_2025 = 'În 2025, FEADR este raportat și sub 45.02.53 (cadrul 2023–2027), pe lângă 48.02.04 (cadrul 2014–2020).';
const EU = 'Fonduri Europene';

const line = (an: number, axa: TaxonomyLine['axa'], cod: string, mapped: [string, string, string | null] | null, realizat = 100n, denumire = 'Linie'): TaxonomyLine => ({
  an,
  axa,
  cod,
  denumire,
  realizat,
  prefix: mapped?.[0] ?? null,
  categorie: mapped?.[1] ?? null,
  note: mapped?.[2] ?? null,
});

const water = (an: number) => line(an, 'cheltuieli', '70.02.05.01', ['70.02.05', 'Apă, Canalizare și Mediu', WATER_NOTE]);
const transfers = (an: number) => [
  line(an, 'venituri', '37.02.03', null, -70876100n, 'Varsaminte din sectiunea de functionare pentru finantarea sectiunii de dezvoltare'),
  line(an, 'venituri', '37.02.04', null, 70876100n, 'Varsaminte din sectiunea de functionare'),
];
const LINES: TaxonomyLine[] = [
  // 2022: no PNRR, no FEADR.
  line(2022, 'venituri', '11.02.02', ['11.02', 'Sume de la bugetul de stat', null]),
  water(2022),
  ...transfers(2022),
  // 2024: PNRR under 42.02.88 and 42.02.89, FEADR under 48.02.04.
  line(2024, 'venituri', '42.02.88.01', ['42.02.88', EU, PNRR]),
  line(2024, 'venituri', '42.02.89.01', ['42.02.89', EU, PNRR]),
  line(2024, 'venituri', '48.02.04.01', ['48.02', EU, null]),
  line(2024, 'venituri', '48.02.04.02', ['48.02', EU, null]),
  water(2024),
  ...transfers(2024),
  line(2024, 'venituri', '37.02.01', null, 5000000n, 'Donatii si sponsorizari'),
  // 2025: also 43.02.49 and 45.02.53.
  line(2025, 'venituri', '42.02.88.01', ['42.02.88', EU, PNRR]),
  line(2025, 'venituri', '42.02.89.03', ['42.02.89', EU, PNRR]),
  line(2025, 'venituri', '43.02.49.01', ['43.02.49', EU, PNRR_2025]),
  line(2025, 'venituri', '45.02.53.01', ['45.02.53', EU, FEADR_2025]),
  line(2025, 'venituri', '48.02.04.01', ['48.02', EU, null]),
  water(2025),
  ...transfers(2025),
  line(2025, 'venituri', '37.02.01', null, 800000n, 'Donatii si sponsorizari'),
];

describe('yearSentences (D-009, „În <an>, X era raportat sub Y”)', () => {
  it('2022: no PNRR or FEADR lines, then the other notes', () => {
    expect(yearSentences(2022, LINES)).toEqual([
      { text: 'În 2022 nu apar linii PNRR sau FEADR în fișierul de venituri.', note: null },
      { text: WATER_NOTE, note: null },
    ]);
  });

  it('2024: PNRR under 42.02.88 and 42.02.89 with its note, FEADR under 48.02.04', () => {
    expect(yearSentences(2024, LINES)).toEqual([
      { text: 'În 2024, PNRR era raportat sub 42.02.88 și 42.02.89, numărat la „Fonduri Europene”.', note: PNRR },
      { text: 'În 2024, FEADR era raportat sub 48.02.04, numărat la „Fonduri Europene”.', note: null },
      { text: WATER_NOTE, note: null },
    ]);
  });

  it('2025: the moved codes 43.02.49 and 45.02.53; a note contained in a longer one is not repeated', () => {
    expect(yearSentences(2025, LINES)).toEqual([
      { text: 'În 2025, PNRR era raportat sub 42.02.88, 42.02.89 și 43.02.49, numărat la „Fonduri Europene”.', note: PNRR_2025 },
      { text: 'În 2025, FEADR era raportat sub 48.02.04 și 45.02.53, numărat la „Fonduri Europene”.', note: FEADR_2025 },
      { text: WATER_NOTE, note: null },
    ]);
  });

  it('names only the fund that is missing', () => {
    const onlyPnrr = LINES.filter((l) => l.an === 2024 && !l.cod.startsWith('48.02'));
    expect(yearSentences(2024, onlyPnrr)[1]).toEqual({ text: 'În 2024 nu apar linii FEADR în fișierul de venituri.', note: null });
  });

  it('a year with no lines has no sentences about other notes', () => {
    expect(yearSentences(2030, LINES)).toEqual([{ text: 'În 2030 nu apar linii PNRR sau FEADR în fișierul de venituri.', note: null }]);
  });
});

describe('uncategorizedSentences (D-018)', () => {
  it('37.02: the transfers between sections, then the other lines of the chapter with their amounts', () => {
    expect(uncategorizedSentences(LINES)).toEqual([
      'Capitolul 37.02 al veniturilor (2022, 2024, 2025). El conține vărsămintele dintre secțiunea de funcționare și cea de dezvoltare (37.02.03 și 37.02.04), care mută bani în interiorul aceluiași buget și nu sunt bani noi. Totalul încasărilor îl include, ca în fișier.',
      'Tot sub 37.02 este raportat „Donatii si sponsorizari” (37.02.01): 50.000 lei în 2024 și 8.000 lei în 2025. Pentru că regula privește tot capitolul, rămâne și el necategorisit.',
      'Toate celelalte linii de cheltuieli și venituri din anii publicați au o categorie.',
    ]);
  });

  it('any other uncategorized chapter or title is named with the generic reason', () => {
    const extra = [line(2025, 'cheltuieli', '99.02.01', null), line(2024, 'sectiune', '84', null)];
    expect(uncategorizedSentences(extra)).toEqual([
      'Capitolul 99.02 al cheltuielilor (2025): nicio regulă din taxonomie nu acoperă codul.',
      'Titlul 84 al cheltuielilor (2024): nicio regulă din taxonomie nu acoperă codul.',
      'Toate celelalte linii de cheltuieli și venituri din anii publicați au o categorie.',
    ]);
  });

  it('nothing uncategorized', () => {
    expect(uncategorizedSentences(LINES.filter((l) => l.prefix !== null))).toEqual([
      'Toate liniile de cheltuieli și venituri din anii publicați au o categorie.',
    ]);
  });
});

describe('checksText', () => {
  it('Romanian plural with „de” from 20, and the differences when there are some', () => {
    expect(checksText(1404, 0, 'expense')).toBe('1.404 verificări (capitole, subcapitole, titluri), toate cu diferența 0,00 lei');
    expect(checksText(160, 0, 'revenue')).toBe('160 de verificări, toate cu diferența 0,00 lei');
    expect(checksText(1476, 2, 'expense')).toBe('1.476 de verificări (capitole, subcapitole, titluri), dintre care 2 cu diferență');
    expect(checksText(19, 1, 'revenue')).toBe('19 verificări, dintre care una cu diferență');
  });
});
