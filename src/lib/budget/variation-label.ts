// What a year-over-year cell says (D-019): a percentage, „nou” (previous value exactly 0 and
// now more than 0), or nothing (no previous year, a negative previous value, 0 → 0).
export type VariationLabel =
  | { kind: 'percent'; bp: number; fataDeAn: number }
  | { kind: 'nou'; fataDeAn: number }
  | { kind: 'none' };

export function variationLabel(
  value: { realizat: bigint; variatie: number | null; fataDeAn: number | null },
  previous: bigint | null,
): VariationLabel {
  if (value.fataDeAn === null) return { kind: 'none' };
  if (value.variatie !== null) return { kind: 'percent', bp: value.variatie, fataDeAn: value.fataDeAn };
  if (previous === 0n && value.realizat > 0n) return { kind: 'nou', fataDeAn: value.fataDeAn };
  return { kind: 'none' };
}
