// CSV export of the explorer's current selection (Q-004, D-014, D-021).
import { describe, expect, it } from 'vitest';
import { asciiName, csvFileName, explorerCsv } from '../../src/lib/budget/csv';

const BOM = '﻿';

describe('explorerCsv', () => {
  it('starts with a BOM, the sep=; line for Excel and the Q-004 header, with CRLF line ends (D-021)', () => {
    const text = explorerCsv([]);
    expect(text.startsWith(BOM)).toBe(true);
    expect(text).toBe(`${BOM}sep=;\r\nAn;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie\r\n`);
  });

  it('has an ASCII-only header: Excel ignores the BOM when the file starts with sep=; (checked 2026-11-30)', () => {
    expect(/^[\x00-\x7F]*$/.test(explorerCsv([]).slice(1))).toBe(true);
  });

  it('writes a code Excel would read as a number (one dot or none) as ="…", other codes as they are', () => {
    const row = (cod: string, titluEconomic: string | null) =>
      explorerCsv([{ an: 2025, cod, denumire: 'X', titluEconomic, aprobat: 0n, realizat: 0n, rataExecutie: null }]).split('\r\n')[2];
    expect(row('55.02', '20.30')).toBe('2025;"=""55.02""";X;"=""20.30""";0;0;');
    expect(row('70.02.05', '85.01.01')).toBe('2025;70.02.05;X;85.01.01;0;0;');
    expect(row('65.02', '10')).toBe('2025;"=""65.02""";X;"=""10""";0;0;');
    expect(row('51.02.01.03', null)).toBe('2025;51.02.01.03;X;;0;0;');
  });

  it('writes amounts as whole lei and the rate as a whole percent, with no decimal separator', () => {
    const text = explorerCsv([
      { an: 2025, cod: '65.02.04.01', denumire: 'Invatamant secundar inferior', titluEconomic: null, aprobat: 411027000n, realizat: 337308500n, rataExecutie: 8206 },
    ]);
    expect(text.split('\r\n')[2]).toBe('2025;65.02.04.01;Invatamant secundar inferior;;4110270;3373085;82');
  });

  it('rounds the rate half away from zero, keeps negative amounts and leaves a null rate empty', () => {
    const row = (rataExecutie: number | null, aprobat = 100n, realizat = 100n) =>
      explorerCsv([{ an: 2025, cod: '51.02.01.03', denumire: 'Plati', titluEconomic: '85.01.01', aprobat, realizat, rataExecutie }]).split('\r\n')[2];
    expect(row(8249)).toBe('2025;51.02.01.03;Plati;85.01.01;1;1;82');
    expect(row(8250)).toBe('2025;51.02.01.03;Plati;85.01.01;1;1;83');
    expect(row(-8250)).toBe('2025;51.02.01.03;Plati;85.01.01;1;1;-83');
    expect(row(null, -2200000n, -3306900n)).toBe('2025;51.02.01.03;Plati;85.01.01;-22000;-33069;');
  });

  it('also writes a code shaped like a date (day.month.year) as ="…", so Excel ro-RO keeps it (review of PR #12)', () => {
    const row = (cod: string, titluEconomic: string | null) =>
      explorerCsv([{ an: 2025, cod, denumire: 'X', titluEconomic, aprobat: 0n, realizat: 0n, rataExecutie: null }]).split('\r\n')[2];
    expect(row('51.02', '20.01.30')).toBe('2025;"=""51.02""";X;"=""20.01.30""";0;0;');
    expect(row('51.02', '10.01.01')).toBe('2025;"=""51.02""";X;"=""10.01.01""";0;0;');
    expect(row('51.02', '31.12.2025')).toBe('2025;"=""51.02""";X;"=""31.12.2025""";0;0;');
    // Not a date: day above 31, month 00 or above 12, a fourth part.
    expect(row('65.02.04', '20.13.01')).toBe('2025;65.02.04;X;20.13.01;0;0;');
    expect(row('51.02.01.03', '20.00.01')).toBe('2025;51.02.01.03;X;20.00.01;0;0;');
    expect(row('70.02.05', '20.01.30.01')).toBe('2025;70.02.05;X;20.01.30.01;0;0;');
  });

  it('refuses an amount that is not whole lei instead of rounding it', () => {
    expect(() => explorerCsv([{ an: 2025, cod: '51.02', denumire: 'Plati', titluEconomic: null, aprobat: -2200005n, realizat: 0n, rataExecutie: null }])).toThrow(
      /whole lei/,
    );
  });

  it('quotes fields with ";", quotes or line breaks, doubling the quotes', () => {
    const text = explorerCsv([
      { an: 2025, cod: '67.02.03.07', denumire: 'Camine "culturale"; sali\nsi biblioteci', titluEconomic: null, aprobat: 0n, realizat: 0n, rataExecutie: 0 },
    ]);
    expect(text.split('\r\n').slice(2).join('\r\n')).toBe('2025;67.02.03.07;"Camine ""culturale""; sali\nsi biblioteci";;0;0;0\r\n');
  });

  it('neutralises a name a spreadsheet would read as a formula', () => {
    const text = explorerCsv([{ an: 2025, cod: '65.02.04.01', denumire: '=HYPERLINK("x")', titluEconomic: null, aprobat: 0n, realizat: 0n, rataExecutie: null }]);
    expect(text.split('\r\n')[2]).toBe(`2025;65.02.04.01;"'=HYPERLINK(""x"")";;0;0;`);
  });
});

describe('csvFileName (D-021)', () => {
  it('names the file after the year, the view and the node', () => {
    expect(csvFileName({ an: 2025, view: 'functional', domeniu: null, cod: null, titlu: null })).toBe('buget-sura-mare-2025-functional-toate.csv');
    expect(csvFileName({ an: 2025, view: 'functional', domeniu: 'educatie_cultura', cod: null, titlu: null })).toBe(
      'buget-sura-mare-2025-functional-educatie_cultura.csv',
    );
    expect(csvFileName({ an: 2025, view: 'functional', domeniu: 'educatie_cultura', cod: '65.02', titlu: null })).toBe(
      'buget-sura-mare-2025-functional-65.02.csv',
    );
    expect(csvFileName({ an: 2024, view: 'economic', domeniu: null, cod: '65.02', titlu: '20' })).toBe('buget-sura-mare-2024-economic-65.02-20.csv');
  });
});

describe('asciiName (D-021: names in ASCII, Excel ignores the BOM after sep=;)', () => {
  it('transliterates every Romanian diacritic, comma and cedilla forms, upper and lower case', () => {
    expect(asciiName('ăâîșțşţ ĂÂÎȘȚŞŢ')).toBe('aaistst AAISTST');
    expect(asciiName('Învățământ secundar')).toBe('Invatamant secundar');
  });

  it('leaves an ASCII name unchanged and normalises decomposed letters first', () => {
    expect(asciiName('TOTAL CHELTUIELI (A.1)')).toBe('TOTAL CHELTUIELI (A.1)');
    expect(asciiName('s\u0326coala')).toBe('scoala');
  });

  it('is applied to the Denumire column only', () => {
    const text = explorerCsv([{ an: 2026, cod: '65.02.04.01', denumire: 'Învățământ', titluEconomic: null, aprobat: 0n, realizat: 0n, rataExecutie: null }]);
    expect(text.split('\r\n')[2]).toBe('2026;65.02.04.01;Invatamant;;0;0;');
  });
});
