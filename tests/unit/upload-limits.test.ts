// Upload limits of the parser (Q-008, D-024): checked before SheetJS turns cells into rows.
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { parseBudgetFile, previewFile, UPLOAD_LIMITS, UploadLimitError } from '../../src/lib/budget/parse';
import { checkXlsxCells, MAX_UNZIPPED_BYTES } from '../../src/lib/budget/xlsx-cells';
import { EXPENSE_ROWS, EXPENSE_WIDTH, csv } from './helpers';

/**
 * An XLSX whose sheet declares `ref` but holds only a few cells. The <dimension> is patched in
 * the ZIP: SheetJS's writer would itself walk the whole declared range.
 */
function xlsxWithRef(ref: string): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet([['Capitol', 'Denumire'], ['5002', 'TOTAL']]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { type: 'array' });
  const entry = zip.FileIndex[zip.FullPaths.findIndex((p: string) => p.endsWith('xl/worksheets/sheet1.xml'))]!;
  const xml = new TextDecoder().decode(entry.content as Uint8Array).replace(/<dimension ref="[^"]+"/, `<dimension ref="${ref}"`);
  entry.content = new TextEncoder().encode(xml);
  entry.size = entry.content.length;
  return new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip' }) as number[]);
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof UploadLimitError) return error.code;
    throw error;
  }
  return undefined;
}

describe('upload limits (D-024)', () => {
  it('has the values chosen by the user', () => {
    expect(UPLOAD_LIMITS).toEqual({ maxBytes: 2 * 1024 * 1024, maxRows: 5000, maxColumns: 30, maxLines: 5000 });
  });

  it('refuses a file over 2 MB before reading it', () => {
    const big = new Uint8Array(UPLOAD_LIMITS.maxBytes + 1);
    big.set([0x50, 0x4b, 0x03, 0x04]);
    expect(codeOf(() => parseBudgetFile(big, 'xlsx', EXPENSE_LAYOUT))).toBe('too_large');
    expect(codeOf(() => previewFile(big, 'xlsx'))).toBe('too_large');
  });

  it('refuses an "XLSX" that is not a ZIP (HTML, SYLK), which SheetJS would otherwise read', () => {
    const html = new TextEncoder().encode('<html><table><tr><td>5002</td></tr></table></html>');
    const sylk = new TextEncoder().encode('ID;P\nC;Y1;X1;K"5002"\nE\n');
    expect(codeOf(() => parseBudgetFile(html, 'xlsx', EXPENSE_LAYOUT))).toBe('not_xlsx');
    expect(codeOf(() => previewFile(sylk, 'xlsx'))).toBe('not_xlsx');
  });

  it('refuses a declared range over 5000 rows quickly, without building it (the review case of PR #1)', () => {
    const file = xlsxWithRef('A1:CV200000');
    expect(file.byteLength).toBeLessThan(20_000);
    const start = performance.now();
    expect(codeOf(() => parseBudgetFile(file, 'xlsx', EXPENSE_LAYOUT))).toBe('too_many_rows');
    expect(codeOf(() => previewFile(file, 'xlsx'))).toBe('too_many_rows');
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('refuses more than 30 columns', () => {
    expect(codeOf(() => previewFile(xlsxWithRef('A1:AE10'), 'xlsx'))).toBe('too_many_columns');
    expect(codeOf(() => previewFile(xlsxWithRef('A1:AD10'), 'xlsx'))).toBeUndefined();
  });

  it('refuses a CSV over 5000 rows', () => {
    const lines = Array.from({ length: UPLOAD_LIMITS.maxRows + 1 }, (_, i) => `${i},x`).join('\n');
    expect(codeOf(() => previewFile(new TextEncoder().encode(lines), 'csv'))).toBe('too_many_rows');
  });

  it('refuses more parsed lines than the limit, before reconciliation', () => {
    const data = csv(EXPENSE_ROWS, EXPENSE_WIDTH);
    expect(codeOf(() => parseBudgetFile(data, 'csv', EXPENSE_LAYOUT, { ...UPLOAD_LIMITS, maxLines: 5 }))).toBe('too_many_lines');
    expect(codeOf(() => parseBudgetFile(data, 'csv', EXPENSE_LAYOUT))).toBeUndefined();
  });

  it('throws an UploadLimitError', () => {
    const html = new TextEncoder().encode('<html></html>');
    expect(() => parseBudgetFile(html, 'xlsx', EXPENSE_LAYOUT)).toThrow(UploadLimitError);
  });
});

describe('previewFile', () => {
  it('returns the first five rows, the size of the declared range and only its columns', () => {
    const p = previewFile(new Uint8Array(readFileSync('data/raw/cheltuieli2025.xlsx')), 'xlsx');
    expect(p.rows).toBe(606);
    expect(p.columns).toBe(16);
    expect(p.cells).toHaveLength(5);
    expect(p.cells[0]).toHaveLength(16);
    expect(p.cells[0]![6]).toBe('Denumire indicator');
    expect(p.cells[2]![0]).toBe('5002');
    expect(p.cells[2]![10]).toBe('48258490');
    expect(p.cells[2]![1]).toBeNull();
  });

  it('reads a CSV as text, keeping leading zeros', () => {
    const p = previewFile(csv(EXPENSE_ROWS, EXPENSE_WIDTH), 'csv');
    expect(p.columns).toBe(16);
    expect(p.cells[3]![1]).toBe('02');
  });
});

/** A small declared range, but `rows` × `perRow` real cells without coordinates (review of PR #14). */
function xlsxWithCells(rows: number, perRow: number): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet([['a']]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { type: 'array' });
  const entry = zip.FileIndex[zip.FullPaths.findIndex((p: string) => p.endsWith('xl/worksheets/sheet1.xml'))]!;
  const row = `<row>${'<c><v>1</v></c>'.repeat(perRow)}</row>`;
  const xml = new TextDecoder()
    .decode(entry.content as Uint8Array)
    .replace(/<dimension ref="[^"]+"/, '<dimension ref="A1:AD100"')
    .replace(/<sheetData>[\s\S]*<\/sheetData>|<sheetData\/>/, `<sheetData>${row.repeat(rows)}</sheetData>`);
  entry.content = new TextEncoder().encode(xml);
  entry.size = entry.content.length;
  return new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }) as number[]);
}

async function asyncCodeOf(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof UploadLimitError) return error.code;
    throw error;
  }
  return undefined;
}

describe('checkXlsxCells (performance and security review of PR #14)', () => {
  it('refuses more cells than 5000 × 30 although the declared range is small, before SheetJS reads them', async () => {
    const file = xlsxWithCells(151, 1000);
    expect(file.byteLength).toBeLessThan(UPLOAD_LIMITS.maxBytes);
    const start = performance.now();
    expect(await asyncCodeOf(() => checkXlsxCells(file))).toBe('too_many_cells');
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('accepts the six real files and a sheet just under the cap', async () => {
    for (const name of ['cheltuieli2022', 'cheltuieli2024', 'cheltuieli2025', 'venituri2022', 'venituri2024', 'venituri2025']) {
      expect(await asyncCodeOf(() => checkXlsxCells(new Uint8Array(readFileSync(`data/raw/${name}.xlsx`)))), name).toBeUndefined();
    }
    expect(await asyncCodeOf(() => checkXlsxCells(xlsxWithCells(150, 999)))).toBeUndefined();
  });

  it('refuses a file whose ZIP directory cannot be read', async () => {
    const broken = new Uint8Array(200);
    broken.set([0x50, 0x4b, 0x03, 0x04]);
    expect(await asyncCodeOf(() => checkXlsxCells(broken))).toBe('not_xlsx');
  });
});

/** A small workbook with one more part `name` holding `content` (compressed). */
function xlsxWithPart(name: string, content: Uint8Array): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a']]), 'Sheet1');
  const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { type: 'array' });
  XLSX.CFB.utils.cfb_add(zip, name, content);
  return new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }) as number[]);
}

/** Overwrites the uncompressed size of every entry, in the central directory and the local headers. */
function lyingSizes(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(data);
  const view = new DataView(out.buffer);
  for (let i = 0; i + 30 <= out.byteLength; i++) {
    const sig = view.getUint32(i, true);
    if (sig === 0x02014b50) view.setUint32(i + 24, size, true);
    else if (sig === 0x04034b50) view.setUint32(i + 22, size, true);
  }
  return out;
}

describe('decompressed size of the workbook (Q-013: 20 MB for all its parts)', () => {
  const big = new TextEncoder().encode(`<sst><si><t>${'x'.repeat(MAX_UNZIPPED_BYTES)}</t></si></sst>`);

  it('is 20 MB', () => {
    expect(MAX_UNZIPPED_BYTES).toBe(20 * 1024 * 1024);
  });

  it('refuses a few cells with huge text, from a file under 2 MB, before SheetJS reads it', async () => {
    const file = xlsxWithPart('xl/sharedStrings.xml', big);
    expect(file.byteLength).toBeLessThan(UPLOAD_LIMITS.maxBytes);
    expect(await asyncCodeOf(() => checkXlsxCells(file))).toBe('too_large_unzipped');
  });

  it('refuses it while inflating when the ZIP directory declares small sizes', async () => {
    const file = lyingSizes(xlsxWithPart('xl/sharedStrings.xml', big), 100);
    expect(await asyncCodeOf(() => checkXlsxCells(file))).toBe('too_large_unzipped');
  });

  it('counts every part, since SheetJS inflates every part', async () => {
    expect(await asyncCodeOf(() => checkXlsxCells(xlsxWithPart('xl/printerSettings/printerSettings9.bin', big)))).toBe('too_large_unzipped');
  });

  it('accepts parts that add up to just under 20 MB', async () => {
    const half = new Uint8Array(MAX_UNZIPPED_BYTES / 2 - 64 * 1024).fill(0x20);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a']]), 'Sheet1');
    const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { type: 'array' });
    XLSX.CFB.utils.cfb_add(zip, 'customXml/item8.xml', half);
    XLSX.CFB.utils.cfb_add(zip, 'customXml/item9.xml', half);
    const file = new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }) as number[]);
    expect(await asyncCodeOf(() => checkXlsxCells(file))).toBeUndefined();
  });
});
