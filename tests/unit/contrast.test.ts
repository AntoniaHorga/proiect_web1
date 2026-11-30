// The canvas charts read the tokens in the browser, where --color-white comes back as "#fff"
// (plan "Polish after the live check"): the contrast helpers accept #RGB as well as #RRGGBB.
import { describe, expect, it } from 'vitest';
import { contrastRatio, readableTextColor } from '../../src/lib/budget/contrast';

describe('contrast with short hex colours', () => {
  it('reads #RGB like #RRGGBB', () => {
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#0369a1')).toBeCloseTo(contrastRatio('#FFFFFF', '#0369A1'), 10);
  });

  it('picks white on the dark Funcționare and Investiții fills when white is given as #fff', () => {
    expect(readableTextColor('#334155', '#fff', '#0f172a')).toBe('#fff');
    expect(readableTextColor('#0369a1', '#fff', '#0f172a')).toBe('#fff');
  });
});
