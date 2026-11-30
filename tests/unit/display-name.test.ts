// D-023: official line names written only in capitals are shown in sentence case; Roman numerals,
// the acronyms TVA, UE, FEN and code prefixes stay as in the file. Names with a lowercase letter are unchanged.
import { describe, expect, it } from 'vitest';
import { displayName } from '../../src/lib/budget/display-name';

describe('displayName', () => {
  it('writes a capitals-only name in sentence case', () => {
    expect(displayName('INVATAMANT')).toBe('Invatamant');
    expect(displayName('AGRICULTURA, SILVICULTURA, SI VANATOARE')).toBe('Agricultura, silvicultura, si vanatoare');
    expect(displayName('TOTAL VENITURI-BUGET LOCAL')).toBe('Total venituri-buget local');
    expect(displayName('ÎNVĂȚĂMÂNT ȘI CULTURĂ')).toBe('Învățământ și cultură');
  });

  it('keeps Roman numerals', () => {
    expect(displayName('TITLUL XV ACTIVE NEFINANCIARE')).toBe('Titlul XV active nefinanciare');
    expect(displayName('TITLUL VIII ASISTENTA SOCIALA')).toBe('Titlul VIII asistenta sociala');
    expect(displayName('TITLUL I CHELTUIELI DE PERSONAL')).toBe('Titlul I cheltuieli de personal');
    expect(displayName('II. VENITURI DIN CAPITAL')).toBe('II. venituri din capital');
    expect(displayName('TITLUL XIX RAMBURSARI DE CREDITE')).toBe('Titlul XIX rambursari de credite');
  });

  it('keeps the acronyms TVA, UE and FEN', () => {
    expect(displayName('SUME DEFALCATE DIN TVA')).toBe('Sume defalcate din TVA');
    expect(displayName('SUME PRIMITE DE LA UE/ALTI DONATORI')).toBe('Sume primite de la UE/alti donatori');
    expect(displayName('PROIECTE CU FINANTARE DIN FONDURI EXTERNE NERAMBURSABILE (FEN) POSTADERARE')).toBe(
      'Proiecte cu finantare din fonduri externe nerambursabile (FEN) postaderare',
    );
  });

  it('keeps code prefixes and numbers', () => {
    expect(displayName('A1.2 IMPOZIT PE VENIT')).toBe('A1.2 impozit pe venit');
    expect(displayName('A. VENITURI FISCALE')).toBe('A. venituri fiscale');
    expect(displayName('C1. VENITURI DIN PROPRIETATE')).toBe('C1. venituri din proprietate');
    expect(displayName('CADRULUI FINANCIAR 2014-2020')).toBe('Cadrului financiar 2014-2020');
  });

  it('leaves a name with any lowercase letter, or without letters, as it is', () => {
    expect(displayName('Invatamant secundar inferior')).toBe('Invatamant secundar inferior');
    expect(displayName('Educație și Cultură')).toBe('Educație și Cultură');
    expect(displayName('TVA - Sume defalcate')).toBe('TVA - Sume defalcate');
    expect(displayName('65.02')).toBe('65.02');
    expect(displayName('')).toBe('');
  });

  it('keeps the length, so the search highlight still lines up', () => {
    const name = 'SUME PRIMITE DE LA UE/ALTI DONATORI IN CONTUL PLATILOR';
    expect(displayName(name)).toHaveLength(name.length);
    expect(displayName(name).toLowerCase()).toBe(name.toLowerCase());
  });
});
