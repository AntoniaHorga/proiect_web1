// DS-001 texts computed from the data: the negative-balance note and the hero summary.
import { describe, expect, it } from 'vitest';
import { investmentSummary, negativeBalanceNote } from '../../src/lib/budget/dashboard-texts';

describe('negativeBalanceNote', () => {
  it('explains a negative balance without claiming where the difference came from', () => {
    expect(negativeBalanceNote(-115731800n)).toBe(
      'Sold negativ: în acest an s-a plătit mai mult decât s-a încasat; sursa diferenței (de ex. excedentul anilor anteriori) nu apare în aceste rapoarte.',
    );
  });

  it('says nothing for zero or a positive balance', () => {
    expect(negativeBalanceNote(0n)).toBeNull();
    expect(negativeBalanceNote(100n)).toBeNull();
  });
});

describe('investmentSummary', () => {
  const row = (an: number, aprobat: bigint, rataExecutie: number | null) => ({ an, aprobat, rataExecutie });

  it('lists the investment execution rate of every year and the growth of approved credits since the first year', () => {
    expect(
      investmentSummary([
        row(2022, 464540000n, 7505),
        row(2024, 2471360000n, 2316),
        row(2025, 3281091000n, 2394),
      ]),
    ).toBe(
      'Rata de execuție a investițiilor: 75,0% (2022), 23,1% (2024), 23,9% (2025). Creditele aprobate pentru investiții au crescut de 7,1 ori în 2025 față de 2022.',
    );
  });

  it('with one year, gives only the rate; with no credits in the first year, no multiple', () => {
    expect(investmentSummary([row(2025, 100n, 5000)])).toBe('Rata de execuție a investițiilor: 50,0% (2025).');
    expect(investmentSummary([row(2022, 0n, null), row(2025, 100n, 5000)])).toBe(
      'Rata de execuție a investițiilor: — (2022), 50,0% (2025).',
    );
  });

  it('says „au scăzut” when the credits went down', () => {
    expect(investmentSummary([row(2022, 1000n, 5000), row(2025, 500n, 5000)])).toBe(
      'Rata de execuție a investițiilor: 50,0% (2022), 50,0% (2025). Creditele aprobate pentru investiții au scăzut la 0,5 din nivelul din 2022 în 2025.',
    );
  });
});
