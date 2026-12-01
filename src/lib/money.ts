// Monetary amounts are integers in bani (D-007): 1 leu = 100 bani.

export class AmountCellError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AmountCellError';
  }
}

export const BANI_PER_LEU = 100n;

const WHOLE_LEI = /^-?\d+$/;

/**
 * Parses one amount cell holding whole lei (DATA.md §4.2 rule 5) into bani.
 * Accepts a numeric cell or text of digits (amounts under 1.000 lei are stored as
 * text in the source files); an empty cell is 0. Anything else is an error.
 */
export function parseAmountCell(value: unknown): bigint {
  if (value === null || value === undefined) return 0n;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new AmountCellError(`not a whole number of lei: ${value}`);
    return BigInt(value) * BANI_PER_LEU;
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (text === '') return 0n;
    if (!WHOLE_LEI.test(text)) throw new AmountCellError(`not a whole number of lei: "${value}"`);
    return BigInt(text) * BANI_PER_LEU;
  }
  throw new AmountCellError(`unexpected cell value: ${String(value)}`);
}

/** Formats bani as lei for display only, e.g. 1234567n -> "12345.67". */
export function baniToLei(bani: bigint): string {
  const sign = bani < 0n ? '-' : '';
  const abs = bani < 0n ? -bani : bani;
  const lei = abs / BANI_PER_LEU;
  const rest = (abs % BANI_PER_LEU).toString().padStart(2, '0');
  return `${sign}${lei}.${rest}`;
}

const groupThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Display only: bani as whole lei, rounded half away from zero, e.g. 2194027900n -> "21.940.279 lei". */
export function formatLei(bani: bigint): string {
  const abs = bani < 0n ? -bani : bani;
  const lei = (abs + BANI_PER_LEU / 2n) / BANI_PER_LEU;
  return `${bani < 0n && lei > 0n ? '-' : ''}${groupThousands(lei.toString())} lei`;
}

/**
 * Display only: bani as lei with two decimals, exact, e.g. 1533618000n -> "15.336.180,00",
 * -2000000n -> "−20.000,00"; `signed` adds "+" to a positive value (a difference).
 */
export function formatBani(bani: bigint, options: { signed?: boolean } = {}): string {
  const abs = bani < 0n ? -bani : bani;
  const text = `${groupThousands((abs / BANI_PER_LEU).toString())},${(abs % BANI_PER_LEU).toString().padStart(2, '0')}`;
  if (bani < 0n) return `−${text}`;
  return options.signed && bani > 0n ? `+${text}` : text;
}

/** Display only: a whole count with dot thousands separators, e.g. 4529 -> "4.529". */
export function formatInteger(n: number): string {
  return `${n < 0 ? '-' : ''}${groupThousands(String(Math.abs(Math.trunc(n))))}`;
}

/** Display only: a / b with one decimal, rounded half up, exact (bigint); null when b ≤ 0. */
export function formatRatio(a: bigint, b: bigint): string | null {
  if (b <= 0n) return null;
  const tenths = (a * 20n + b) / (2n * b);
  return `${groupThousands((tenths / 10n).toString())},${tenths % 10n}`;
}

/**
 * Display only: basis points (1/100 of a percent) with one decimal, e.g. 4550 -> "45,5%".
 * The second decimal is cut, not rounded, so a rate under 10% (D-010) never reads as "10,0%".
 */
export function formatBasisPoints(bp: number, options: { signed?: boolean } = {}): string {
  const abs = Math.abs(bp);
  // A non-zero value that would read as 0,0% (e.g. 8.000 lei of 20,78 mil.).
  if (abs > 0 && abs < 10) return 'sub 0,1%';
  const text = `${groupThousands(String(Math.trunc(abs / 100)))},${Math.trunc((abs % 100) / 10)}%`;
  if (bp < 0 && abs >= 10) return `-${text}`;
  return options.signed && bp > 0 ? `+${text}` : text;
}
