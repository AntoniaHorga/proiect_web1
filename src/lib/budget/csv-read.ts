// D-030 (review #20): a .csv upload is read only as RFC 4180 CSV. SheetJS has no CSV-only read mode:
// given text it guesses HTML, SYLK, DIF or PRN. The rows go to XLSX.utils.aoa_to_sheet (parse.ts).
// The D-024 limits are checked while reading, so a huge row never becomes cells.
import { UploadLimitError } from './parse';

/** Separators in SheetJS's order of preference on a tie (its guess_sep weights). */
const SEPARATORS = [',', '\t', ';'] as const;

/** The most frequent of , tab and ; in the first line, outside quotes; "," when there is none (as SheetJS chose before). */
function separatorOf(text: string): string {
  const count = new Map<string, number>(SEPARATORS.map((s) => [s, 0]));
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === '\n' || ch === '\r')) break;
    else if (!quoted && count.has(ch)) count.set(ch, count.get(ch)! + 1);
  }
  return SEPARATORS.reduce((best, s) => (count.get(s)! > count.get(best)! ? s : best), ',');
}

/**
 * Rows of cells, an empty cell as null. Quotes, a doubled quote, a quoted separator or line break,
 * CRLF or LF; a BOM is ignored. Stops after maxRows + 1 rows (the caller reports the row limit);
 * refuses a row wider than maxColumns as soon as it is.
 */
export function readCsv(input: string, limits: { maxRows: number; maxColumns: number }): (string | null)[][] {
  const text = input.startsWith('﻿') ? input.slice(1) : input;
  const sep = separatorOf(text);
  const rows: (string | null)[][] = [];
  let row: (string | null)[] = [];
  let cell = '';
  let quoted = false;
  let i = 0;

  const endCell = () => {
    row.push(cell === '' ? null : cell);
    cell = '';
    if (row.length > limits.maxColumns) {
      throw new UploadLimitError('too_many_columns', `a row has more than ${limits.maxColumns} columns`);
    }
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };

  while (i < text.length && rows.length <= limits.maxRows) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 2;
        continue;
      }
      if (ch === '"') quoted = false;
      else cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) endCell();
    else if (ch === '\r' && text[i + 1] === '\n') {
      endRow();
      i += 1;
    } else if (ch === '\n' || ch === '\r') endRow();
    else cell += ch;
    i += 1;
  }
  if (rows.length <= limits.maxRows && (cell !== '' || row.length > 0)) endRow();
  return rows;
}
