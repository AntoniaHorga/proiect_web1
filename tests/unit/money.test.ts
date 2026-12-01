import { describe, expect, it } from 'vitest';
import { AmountCellError, baniToLei, formatBani, formatBasisPoints, formatLei, formatRatio, parseAmountCell } from '../../src/lib/money';

describe('parseAmountCell (DATA.md §4.2 rule 5, D-007)', () => {
  it('converts whole lei from numeric cells to bani', () => {
    expect(parseAmountCell(25000)).toBe(2500000n);
    expect(parseAmountCell(0)).toBe(0n);
  });

  it('converts whole lei stored as text to bani', () => {
    expect(parseAmountCell('890')).toBe(89000n);
    expect(parseAmountCell(' 25 ')).toBe(2500n);
  });

  it('keeps legitimate negative values', () => {
    expect(parseAmountCell('-5953')).toBe(-595300n);
    expect(parseAmountCell(-708761)).toBe(-70876100n);
  });

  it('treats an empty cell as 0', () => {
    expect(parseAmountCell(null)).toBe(0n);
    expect(parseAmountCell(undefined)).toBe(0n);
    expect(parseAmountCell('')).toBe(0n);
    expect(parseAmountCell('   ')).toBe(0n);
  });

  it('rejects text that is not a whole number', () => {
    for (const bad of ['abc', '1.890', '1,5', '12a', '--3']) {
      expect(() => parseAmountCell(bad)).toThrow(AmountCellError);
    }
  });

  it('rejects fractional or unsafe numbers', () => {
    expect(() => parseAmountCell(12.5)).toThrow(AmountCellError);
    expect(() => parseAmountCell(Number.NaN)).toThrow(AmountCellError);
    expect(() => parseAmountCell(2 ** 60)).toThrow(AmountCellError);
  });

  it('rejects values that are neither numbers nor text', () => {
    expect(() => parseAmountCell(true)).toThrow(AmountCellError);
  });
});

describe('baniToLei', () => {
  it('formats bani as lei with two decimals', () => {
    expect(baniToLei(1242339100n)).toBe('12423391.00');
    expect(baniToLei(5n)).toBe('0.05');
    expect(baniToLei(-595300n)).toBe('-5953.00');
    expect(baniToLei(-5n)).toBe('-0.05');
  });
});

describe('formatLei (display only, D-007)', () => {
  it('formats whole lei with dot thousands separators', () => {
    expect(formatLei(2194027900n)).toBe('21.940.279 lei');
    expect(formatLei(0n)).toBe('0 lei');
    expect(formatLei(99900n)).toBe('999 lei');
  });

  it('rounds bani to the nearest leu, half away from zero, and keeps the sign', () => {
    expect(formatLei(33333n)).toBe('333 lei');
    expect(formatLei(15050n)).toBe('151 lei');
    expect(formatLei(-115731800n)).toBe('-1.157.318 lei');
    expect(formatLei(-150n)).toBe('-2 lei');
  });
});

describe('formatBasisPoints', () => {
  it('shows one decimal with a comma, cut (not rounded) so 9,99% never reads as 10%', () => {
    expect(formatBasisPoints(4550)).toBe('45,5%');
    expect(formatBasisPoints(0)).toBe('0,0%');
    expect(formatBasisPoints(999)).toBe('9,9%');
    expect(formatBasisPoints(5)).toBe('sub 0,1%'); // changed 2026-11-30: approved plan, „sub 0,1%”
  });

  it('adds a plus sign on request, for variations', () => {
    expect(formatBasisPoints(36750, { signed: true })).toBe('+367,5%');
    expect(formatBasisPoints(-1230, { signed: true })).toBe('-12,3%');
  });
});

describe('formatBasisPoints under 0,1%', () => {
  it('shows „sub 0,1%” for a non-zero value under 10 basis points; exactly 0 stays 0,0%', () => {
    expect(formatBasisPoints(4)).toBe('sub 0,1%');
    expect(formatBasisPoints(9)).toBe('sub 0,1%');
    expect(formatBasisPoints(-4, { signed: true })).toBe('sub 0,1%');
    expect(formatBasisPoints(10)).toBe('0,1%');
    expect(formatBasisPoints(0)).toBe('0,0%');
  });
});

describe('formatRatio (display only, exact bigint)', () => {
  it('divides two amounts with one decimal, rounded half up', () => {
    expect(formatRatio(3281091000n, 464540000n)).toBe('7,1'); // 7,063
    expect(formatRatio(300n, 100n)).toBe('3,0');
    expect(formatRatio(1n, 3n)).toBe('0,3');
  });

  it('gives null when the base is not positive', () => {
    expect(formatRatio(100n, 0n)).toBeNull();
    expect(formatRatio(100n, -5n)).toBeNull();
  });
});

describe('formatBani (display only, DS-005: every amount of a card with ,00)', () => {
  it('lei with dot thousands and two decimals, exact', () => {
    expect(formatBani(1533618000n)).toBe('15.336.180,00');
    expect(formatBani(0n)).toBe('0,00');
    expect(formatBani(50n)).toBe('0,50');
    expect(formatBani(-2000000n)).toBe('−20.000,00');
  });

  it('signed: + for a positive difference, − for a negative one, none for 0', () => {
    expect(formatBani(50n, { signed: true })).toBe('+0,50');
    expect(formatBani(-2000000n, { signed: true })).toBe('−20.000,00');
    expect(formatBani(0n, { signed: true })).toBe('0,00');
  });
});
