// DS-001 sentences computed from the data. They say only what the files support (D-011).
import { formatBasisPoints, formatRatio } from '../money';

/** Under „Sold (încasări − plăți)” when it is negative; the files do not say what covered the difference. */
export function negativeBalanceNote(sold: bigint): string | null {
  return sold < 0n
    ? 'Sold negativ: în acest an s-a plătit mai mult decât s-a încasat; sursa diferenței (de ex. excedentul anilor anteriori) nu apare în aceste rapoarte.'
    : null;
}

/**
 * The hero summary over every published year: the investment execution rate per year and how
 * many times the approved investment credits of the last year are those of the first year
 * (a display ratio of two SQL amounts, D-011 owner note).
 */
export function investmentSummary(rows: { an: number; aprobat: bigint; rataExecutie: number | null }[]): string {
  const rates = rows.map((r) => `${r.rataExecutie === null ? '—' : formatBasisPoints(r.rataExecutie)} (${r.an})`).join(', ');
  let text = `Rata de execuție a investițiilor: ${rates}.`;
  const first = rows[0];
  const last = rows.at(-1);
  const ratio = first && last && first !== last ? formatRatio(last.aprobat, first.aprobat) : null;
  if (first && last && ratio !== null) {
    text +=
      last.aprobat >= first.aprobat
        ? ` Creditele aprobate pentru investiții au crescut de ${ratio} ori în ${last.an} față de ${first.an}.`
        : ` Creditele aprobate pentru investiții au scăzut la ${ratio} din nivelul din ${first.an} în ${last.an}.`;
  }
  return text;
}
