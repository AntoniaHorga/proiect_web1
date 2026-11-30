// CSV export of the explorer's current selection (Q-004, D-014, D-021): ";" separator, decimal
// comma, UTF-8 with BOM, CRLF line ends (RFC 4180 quoting), so it opens in Excel with Romanian settings.
import { BANI_PER_LEU } from '../money';
import type { ExplorerView } from './view-params';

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

const HEADER = ['An', 'Cod Capitol', 'Denumire', 'Titlu Economic', 'Sumă Aprobată', 'Sumă Executată', 'Procent Execuție'];

/** Bani as lei with a decimal comma and no thousands separator, e.g. 411027000n -> "4110270,00". */
function leiCell(bani: bigint): string {
  const abs = bani < 0n ? -bani : bani;
  return `${bani < 0n ? '-' : ''}${abs / BANI_PER_LEU},${(abs % BANI_PER_LEU).toString().padStart(2, '0')}`;
}

/** Basis points as a percentage with two decimals, e.g. 8206 -> "82,06"; empty when null. */
function rateCell(bp: number | null): string {
  if (bp === null) return '';
  const abs = Math.abs(bp);
  return `${bp < 0 ? '-' : ''}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

/** Text: a leading =, +, -, @ would be read as a formula, so it gets a "'" first; quoted when needed. */
function textCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function explorerCsv(lines: CsvLine[]): string {
  const rows = [HEADER.join(';')];
  for (const l of lines) {
    rows.push(
      [String(l.an), textCell(l.cod), textCell(l.denumire), textCell(l.titluEconomic ?? ''), leiCell(l.aprobat), leiCell(l.realizat), rateCell(l.rataExecutie)].join(';'),
    );
  }
  return `﻿${rows.join('\r\n')}\r\n`;
}

/** D-021: buget-sura-mare-<an>-<view>-<cod>.csv; the node is the code (and titlu), the domain, or "toate". */
export function csvFileName(s: { an: number; view: ExplorerView; domeniu: string | null; cod: string | null; titlu: string | null }): string {
  const node = s.cod ? (s.titlu ? `${s.cod}-${s.titlu}` : s.cod) : (s.domeniu ?? 'toate');
  return `buget-sura-mare-${s.an}-${s.view}-${node}.csv`;
}
