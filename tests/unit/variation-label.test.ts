// Review of PR #8, finding 4: „nou” only when the previous published value is exactly 0.
import { describe, expect, it } from 'vitest';
import { variationLabel } from '../../src/lib/budget/variation-label';

const value = (realizat: bigint, variatie: number | null, fataDeAn: number | null = 2022) => ({ realizat, variatie, fataDeAn });

describe('variationLabel', () => {
  it('shows the percentage when there is one', () => {
    expect(variationLabel(value(150n, 5000), 100n)).toEqual({ kind: 'percent', bp: 5000, fataDeAn: 2022 });
  });

  it('is „nou” only for 0 → more than 0', () => {
    expect(variationLabel(value(100n, null), 0n)).toEqual({ kind: 'nou', fataDeAn: 2022 });
  });

  it('shows nothing after a negative previous value, for 0 → 0, or without a previous year', () => {
    expect(variationLabel(value(100_000n, null), -5_000n)).toEqual({ kind: 'none' });
    expect(variationLabel(value(0n, null), 0n)).toEqual({ kind: 'none' });
    expect(variationLabel(value(100n, null, null), null)).toEqual({ kind: 'none' });
  });
});
