// CSV export of the explorer's current selection (Q-004, D-014, D-021).
import { describe, expect, it } from 'vitest';
import { csvFileName, explorerCsv } from '../../src/lib/budget/csv';

const BOM = '﻿';

describe('explorerCsv', () => {
  it('starts with a BOM and the Q-004 header, separated by ";", with CRLF line ends', () => {
    const text = explorerCsv([]);
    expect(text.startsWith(BOM)).toBe(true);
    expect(text).toBe(`${BOM}An;Cod Capitol;Denumire;Titlu Economic;Sumă Aprobată;Sumă Executată;Procent Execuție\r\n`);
  });

  it('writes lei with a decimal comma and two decimals, and the rate with two decimals', () => {
    const text = explorerCsv([
      { an: 2025, cod: '65.02.04.01', denumire: 'Invatamant secundar inferior', titluEconomic: null, aprobat: 411027000n, realizat: 337308500n, rataExecutie: 8206 },
    ]);
    expect(text.split('\r\n')[1]).toBe('2025;65.02.04.01;Invatamant secundar inferior;;4110270,00;3373085,00;82,06');
  });

  it('keeps negative amounts and bani, and leaves the rate empty when it is null', () => {
    const text = explorerCsv([
      { an: 2025, cod: '51.02', denumire: 'Plati efectuate in anii precedenti', titluEconomic: '85.01.01', aprobat: -2200005n, realizat: -3306907n, rataExecutie: null },
    ]);
    expect(text.split('\r\n')[1]).toBe('2025;51.02;Plati efectuate in anii precedenti;85.01.01;-22000,05;-33069,07;');
  });

  it('quotes fields with ";", quotes or line breaks, doubling the quotes', () => {
    const text = explorerCsv([
      { an: 2025, cod: '67.02.03.07', denumire: 'Camine "culturale"; sali\nsi biblioteci', titluEconomic: null, aprobat: 0n, realizat: 0n, rataExecutie: 0 },
    ]);
    expect(text.split('\r\n').slice(1).join('\r\n')).toBe('2025;67.02.03.07;"Camine ""culturale""; sali\nsi biblioteci";;0,00;0,00;0,00\r\n');
  });

  it('neutralises a name a spreadsheet would read as a formula', () => {
    const text = explorerCsv([{ an: 2025, cod: '65.02', denumire: '=HYPERLINK("x")', titluEconomic: null, aprobat: 0n, realizat: 0n, rataExecutie: null }]);
    expect(text.split('\r\n')[1]).toBe(`2025;65.02;"'=HYPERLINK(""x"")";;0,00;0,00;`);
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
