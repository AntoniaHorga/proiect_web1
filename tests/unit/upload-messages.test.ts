// Upload and mapping errors on screen are Romanian only; the English detail goes to the log (user, 2026-11-30).
import { describe, expect, it } from 'vitest';
import { fileErrorMessage } from '../../src/app/admin/upload-messages';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { parseBudgetFile, previewFile, UPLOAD_LIMITS, UploadLimitError } from '../../src/lib/budget/parse';
import { EXPENSE_ROWS, EXPENSE_WIDTH, csv, exp, type Row } from './helpers';

const ENGLISH = /\b(invalid|row|column|code|amount|file|lines?|expected|found|whole|number|not|sheet|first|data|more than|bytes|fragments?)\b/i;

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    const message = fileErrorMessage(error);
    if (message === null) throw error;
    return message;
  }
  throw new Error('no error');
}
const parse = (rows: Row[]) => () => parseBudgetFile(csv(rows, EXPENSE_WIDTH), 'csv', EXPENSE_LAYOUT);

describe('fileErrorMessage', () => {
  const cases: [string, () => unknown, RegExp][] = [
    ['an invalid code', parse([{ ...EXPENSE_ROWS[0]!, c: '5002' }, { t: '2X', name: 'X' }, ...EXPENSE_ROWS.slice(1)]), /^Rândul 4, coloana D: „2X” nu este un cod de titlu valid \(două cifre\)\. Verifică maparea coloanelor\.$/],
    ['an invalid chapter', parse([{ c: '50', name: 'X' }]), /^Rândul 3, coloana A: „50” nu este un cod de capitol valid \(patru cifre\)\./],
    ['an amount that is not whole lei', parse([{ ...EXPENSE_ROWS[0]!, v: exp('12,5', null) }]), /^Rândul 3, coloana K: „12,5” nu este o sumă în lei întregi\./],
    ['a first row without a code', parse([{ name: 'Fără cod' }]), /^Rândul 3: primul rând de date nu are un cod bugetar\./],
    ['amounts on two fragments', parse([{ c: '5002', name: 'TOTAL', v: exp('1', '1') }, { name: 'continuare', v: exp('1', '1') }]), /^Rândul 4: două fragmente ale aceleiași linii au sume\./],
    ['too many total rows', parse([...EXPENSE_ROWS, { c: '5002', name: 'TOTAL', v: exp('1', '1') }]), /^Rândul \d+: fișierul are mai mult de 2 rânduri de total „5002”\./],
    ['a missing total row', parse(EXPENSE_ROWS.slice(1, 10)), /^Fișierul trebuie să aibă 2 rânduri de total „5002”; are 0\./],
    ['a CSV that is not UTF-8', () => previewFile(new Uint8Array([0x41, 0xe9, 0x42]), 'csv'), /^Fișierul CSV nu este în UTF-8\./],
    ['an XLSX that is not a workbook', () => previewFile(new TextEncoder().encode('<html>'), 'xlsx'), /^Fișierul nu este un registru XLSX valid\.$/],
    ['a workbook that inflates past 20 MB', () => { throw new UploadLimitError('too_large_unzipped', 'more than 20971520 bytes once inflated'); }, /^Fișierul are mai mult de 20 MB după dezarhivare\.$/],
    ['a file over the size limit', () => previewFile(new Uint8Array(UPLOAD_LIMITS.maxBytes + 1), 'csv'), /^Fișierul are mai mult de 2 MB\.$/],
  ];
  for (const [name, fn, expected] of cases) {
    it(`${name}: Romanian only`, () => {
      const message = messageOf(fn);
      expect(message).toMatch(expected);
      expect(message).not.toMatch(ENGLISH);
    });
  }

  it('is null for an error that is not about the file', () => {
    expect(fileErrorMessage(new Error('database down'))).toBeNull();
  });
});
