// CSV export of the explorer's current selection (Q-004, D-014, D-021), of the search results and of the comparisons (D-028): UTF-8 with BOM, a first line
// "sep=;", ";" separator, CRLF line ends (RFC 4180 quoting). Amounts are whole lei and the rate a whole
// percent, with no decimal separator, so the file opens in columns in Excel in any language. Excel
// ignores the BOM after "sep=;", so the header and the names are ASCII (names transliterated, since an
// uploaded file may have diacritics, D-021), and a code Excel would read as a number is written as ="55.02".
import type { Comparison, YearValue } from '../../db/budget-queries';
import type { SearchResult } from '../../db/explorer-queries';
import { BANI_PER_LEU } from '../money';
import type { ComparisonAxis, ExplorerView } from './view-params';

export interface CsvLine {
  an: number;
  /** The functional code (functional view) or the chapter (economic view). */
  cod: string;
  denumire: string;
  /** The economic code of a mixed-block line; null in the functional view. */
  titluEconomic: string | null;
  aprobat: bigint;
  realizat: bigint;
  /** Basis points (D-019), null when credite definitive are not positive. */
  rataExecutie: number | null;
}

const HEADER = ['An', 'Cod Capitol', 'Denumire', 'Titlu Economic', 'Suma Aprobata', 'Suma Executata', 'Procent Executie'];

/** Bani as whole lei, e.g. 411027000n -> "4110270". The import only stores whole lei (D-007); anything else is an error. */
function leiCell(bani: bigint): string {
  if (bani % BANI_PER_LEU !== 0n) throw new Error(`CSV: amount is not whole lei: ${bani} bani`);
  return String(bani / BANI_PER_LEU);
}

/** Basis points as a whole percent, rounded half away from zero, e.g. 8250 -> "83"; empty when null. */
function rateCell(bp: number | null): string {
  if (bp === null) return '';
  const whole = Math.trunc((Math.abs(bp) + 50) / 100);
  return `${bp < 0 && whole > 0 ? '-' : ''}${whole}`;
}

const ASCII: Record<string, string> = { ă: 'a', â: 'a', î: 'i', ș: 's', ş: 's', ț: 't', ţ: 't', Ă: 'A', Â: 'A', Î: 'I', Ș: 'S', Ş: 'S', Ț: 'T', Ţ: 'T' };

/** D-021: a line name without Romanian diacritics; the database, the API and the screens keep them. */
export function asciiName(name: string): string {
  return name.normalize('NFC').replace(/[ăâîșşțţĂÂÎȘŞȚŢ]/g, (c) => ASCII[c]!);
}

/** Text: a leading =, +, -, @ would be read as a formula, so it gets a "'" first; quoted when needed. */
function textCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** A code Excel with Romanian settings reads as a date (day.month.year), e.g. "20.01.30" (review of PR #12). */
function looksLikeDate(code: string): boolean {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/.exec(code);
  return m !== null && Number(m[1]) >= 1 && Number(m[1]) <= 31 && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

/**
 * A budget code; one Excel would turn into a number ("55.02" -> 55.02, "20.30" -> 20.3) or a date
 * ("20.01.30" -> 20.01.2030) is written as ="…" (D-021).
 */
function codeCell(code: string): string {
  return /^\d+(\.\d+)?$/.test(code) || looksLikeDate(code) ? `"=""${code}"""` : textCell(code);
}

const FILE_HEAD = 'sep=;';
const finish = (rows: string[]) => `\uFEFF${rows.join('\r\n')}\r\n`;

export function explorerCsv(lines: CsvLine[]): string {
  const rows = [FILE_HEAD, HEADER.join(';')];
  for (const l of lines) {
    rows.push(
      [String(l.an), codeCell(l.cod), textCell(asciiName(l.denumire)), l.titluEconomic === null ? '' : codeCell(l.titluEconomic), leiCell(l.aprobat), leiCell(l.realizat), rateCell(l.rataExecutie)].join(';'),
    );
  }
  return finish(rows);
}

/** D-021: buget-sura-mare-<an>-<view>-<cod>.csv; the node is the code (and titlu), the domain, or "toate". */
export function csvFileName(s: { an: number; view: ExplorerView; domeniu: string | null; cod: string | null; titlu: string | null }): string {
  const node = s.cod ? (s.titlu ? `${s.cod}-${s.titlu}` : s.cod) : (s.domeniu ?? 'toate');
  return `buget-sura-mare-${s.an}-${s.view}-${node}.csv`;
}


const SEARCH_HEADER = [...HEADER, 'Tip'];
const TIP_LABEL: Record<SearchResult['tip'], string> = { cheltuieli: 'Cheltuieli', venituri: 'Venituri' };

/** C-007 (D-028): every search result of every year, in the order given (newest year first). */
export function searchCsv(ani: { an: number; rezultate: SearchResult[] }[]): string {
  const rows = [FILE_HEAD, SEARCH_HEADER.join(';')];
  for (const y of ani) {
    for (const r of y.rezultate) {
      rows.push([String(y.an), codeCell(r.cod), textCell(asciiName(r.denumire)), '', leiCell(r.aprobat), leiCell(r.realizat), rateCell(r.rataExecutie), TIP_LABEL[r.tip]].join(';'));
    }
  }
  return finish(rows);
}

/** D-028: buget-sura-mare-cautare-<q>.csv, the query in ASCII lower case, every other character as "-". */
export function searchCsvFileName(q: string): string {
  return `buget-sura-mare-cautare-${asciiName(q).toLowerCase().replace(/[^a-z0-9]/g, '-')}.csv`;
}

const COMPARISON_HEADER = ['An', 'Axa', 'Cod', 'Categorie', 'Suma Aprobata', 'Suma Executata', 'Procent Executie', 'Variatie Procent'];

/**
 * C-008 (D-028): one row per category and year, then a Total row per year. Lei only: a per-capita
 * amount is not whole lei, and D-021 never rounds an amount.
 */
export function comparisonCsv(c: Comparison): string {
  if (c.unitate !== 'lei') throw new Error('CSV: the comparison is exported in lei only');
  const row = (cod: string, categorie: string, v: YearValue) =>
    [String(v.an), c.axa, cod, categorie, leiCell(v.aprobat), leiCell(v.realizat), rateCell(v.rataExecutie), rateCell(v.variatie)].join(';');
  const rows = [FILE_HEAD, COMPARISON_HEADER.join(';')];
  for (const r of c.randuri) for (const v of r.ani) rows.push(row(codeCell(r.cheie), textCell(asciiName(r.denumire)), v));
  for (const v of c.totaluri) rows.push(row('', 'Total', v));
  return finish(rows);
}

export const comparisonCsvFileName = (axa: ComparisonAxis) => `buget-sura-mare-comparatii-${axa}.csv`;
