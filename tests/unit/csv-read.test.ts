// D-030 (review #20): a .csv upload is read only as RFC 4180 CSV, never by SheetJS format detection.
import { describe, expect, it } from 'vitest';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { readCsv } from '../../src/lib/budget/csv-read';
import { parseBudgetFile, previewFile, UploadLimitError } from '../../src/lib/budget/parse';

const LIMITS = { maxRows: 5000, maxColumns: 30 };

describe('readCsv', () => {
  it('splits rows on CRLF or LF and fields on the separator', () => {
    expect(readCsv('a,b,c\r\n1,2,3\n4,5,6\n', LIMITS)).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
      ['4', '5', '6'],
    ]);
  });

  it('keeps a quoted separator, a quoted line break and a doubled quote', () => {
    expect(readCsv('cod,denumire\n"65.02","Cămine ""culturale"", săli\r\nși biblioteci"\n', LIMITS)).toEqual([
      ['cod', 'denumire'],
      ['65.02', 'Cămine "culturale", săli\r\nși biblioteci'],
    ]);
  });

  it('ignores a BOM and a missing final line break, keeps empty fields as null', () => {
    expect(readCsv('﻿a,,c\n1,2,', LIMITS)).toEqual([
      ['a', null, 'c'],
      ['1', '2', null],
    ]);
  });

  it('chooses the most frequent of , ; and tab in the first line, outside quotes', () => {
    expect(readCsv('a;b;c\n1,5;2;3\n', LIMITS)).toEqual([
      ['a', 'b', 'c'],
      ['1,5', '2', '3'],
    ]);
    expect(readCsv('a\tb\n"x;y;z"\t2\n', LIMITS)).toEqual([
      ['a', 'b'],
      ['x;y;z', '2'],
    ]);
    expect(readCsv('"a;b;c",d\n1,2\n', LIMITS)).toEqual([
      ['a;b;c', 'd'],
      ['1', '2'],
    ]);
    expect(readCsv('abc\n1\n', LIMITS)).toEqual([['abc'], ['1']]);
  });

  it('reads text that looks like HTML, SYLK or DIF as plain CSV cells', () => {
    expect(readCsv('<html><body><table><tr><td>1</td></tr></table></body></html>\n', LIMITS)).toEqual([
      ['<html><body><table><tr><td>1</td></tr></table></body></html>'],
    ]);
    expect(readCsv('ID;PWXL;N;E\nC;Y1;X1;K"x"\nE\n', LIMITS)).toEqual([
      ['ID', 'PWXL', 'N', 'E'],
      ['C', 'Y1', 'X1', 'K"x"'],
      ['E'],
    ]);
    expect(readCsv('TABLE\n0,1\n"x"\n', LIMITS)).toEqual([['TABLE'], ['0', '1'], ['x']]);
  });

  it('stops after maxRows + 1 rows, so the row limit can still be reported', () => {
    const text = Array.from({ length: 10 }, (_, i) => `r${i},x`).join('\n');
    expect(readCsv(text, { maxRows: 3, maxColumns: 30 })).toHaveLength(4);
  });

  it('refuses a row wider than maxColumns while reading (D-024)', () => {
    const wide = `${Array.from({ length: 31 }, () => '1').join(',')}\n`;
    expect(() => readCsv(wide, LIMITS)).toThrow(UploadLimitError);
    expect(() => readCsv(wide, LIMITS)).toThrow(/30 columns/);
  });
});

describe('parseBudgetFile — a .csv is never read as another format (D-030)', () => {
  it('shows an HTML table uploaded as .csv as its text, not as a parsed table', () => {
    const html = new TextEncoder().encode('<table><tr><td>5002</td><td>1</td></tr></table>\n');
    expect(previewFile(html, 'csv')).toEqual({ rows: 1, columns: 1, cells: [['<table><tr><td>5002</td><td>1</td></tr></table>']] });
  });

  it('refuses a CSV with a 1M-cell row before building any sheet', () => {
    const wide = new TextEncoder().encode(`${'1,'.repeat(1_000_000)}1\n`);
    expect(() => parseBudgetFile(wide, 'csv', EXPENSE_LAYOUT)).toThrow(/columns/);
  });
});
