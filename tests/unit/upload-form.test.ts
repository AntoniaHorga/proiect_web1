// The two upload forms of /admin (D-024, PATTERN-008): only the named fields are read.
import { describe, expect, it } from 'vitest';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { readMappingForm, readUploadForm } from '../../src/lib/budget/upload-form';

const SHA = 'a'.repeat(64);

function form(fields: Record<string, string | File>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

/** The mapping form of a layout, as the selects post it. */
function mapping(layout = EXPENSE_LAYOUT, extra: Record<string, string> = {}): FormData {
  const fields: Record<string, string> = {
    sha256: SHA,
    format: 'xlsx',
    kind: layout.kind,
    fiscalYear: '2026',
    filename: 'cheltuieli2026.xlsx',
    headerRows: String(layout.headerRows),
    name: String(layout.name),
  };
  for (const [k, v] of Object.entries(layout.codes)) fields[`code_${k}`] = String(v);
  for (const [k, v] of Object.entries(layout.amounts)) fields[`amount_${k}`] = String(v);
  return form({ ...fields, ...extra });
}

describe('readUploadForm', () => {
  const file = (name: string, body = 'x') => new File([body], name);

  it('reads the file, its format from the extension, the kind and the year', () => {
    const r = readUploadForm(form({ file: file('Cheltuieli 2026.XLSX'), kind: 'expense', fiscalYear: '2026' }));
    expect(r).toMatchObject({ ok: true, value: { format: 'xlsx', kind: 'expense', fiscalYear: 2026, filename: 'Cheltuieli 2026.XLSX' } });
    expect(readUploadForm(form({ file: file('v.csv'), kind: 'revenue', fiscalYear: '2000' }))).toMatchObject({ ok: true, value: { format: 'csv' } });
  });

  it('refuses a missing or empty file, or another extension', () => {
    expect(readUploadForm(form({ kind: 'expense', fiscalYear: '2026' }))).toEqual({ ok: false, error: 'file' });
    expect(readUploadForm(form({ file: file('a.xlsx', ''), kind: 'expense', fiscalYear: '2026' }))).toEqual({ ok: false, error: 'file' });
    expect(readUploadForm(form({ file: file('a.xls'), kind: 'expense', fiscalYear: '2026' }))).toEqual({ ok: false, error: 'file' });
  });

  it('refuses another kind or a year outside 2000-2100', () => {
    expect(readUploadForm(form({ file: file('a.xlsx'), kind: 'other', fiscalYear: '2026' }))).toEqual({ ok: false, error: 'kind' });
    expect(readUploadForm(form({ file: file('a.xlsx'), kind: 'expense', fiscalYear: '1999' }))).toEqual({ ok: false, error: 'year' });
    expect(readUploadForm(form({ file: file('a.xlsx'), kind: 'expense', fiscalYear: '2101' }))).toEqual({ ok: false, error: 'year' });
    expect(readUploadForm(form({ file: file('a.xlsx'), kind: 'expense', fiscalYear: '2026.5' }))).toEqual({ ok: false, error: 'year' });
  });
});

describe('readMappingForm', () => {
  it('builds the ColumnLayout of the selects', () => {
    const r = readMappingForm(mapping());
    expect(r).toEqual({
      ok: true,
      value: { sha256: SHA, format: 'xlsx', fiscalYear: 2026, filename: 'cheltuieli2026.xlsx', layout: EXPENSE_LAYOUT, layoutName: null },
    });
    expect(readMappingForm(mapping(REVENUE_LAYOUT))).toMatchObject({ ok: true, value: { layout: REVENUE_LAYOUT } });
  });

  it('ignores fields it does not name (Q-009): statuses, other kinds\' fields', () => {
    const r = readMappingForm(mapping(REVENUE_LAYOUT, { reconciliation_status: 'exact_match', status: 'published', code_titlu: '3', amount_plati_efectuate: '13' }));
    expect(r).toMatchObject({ ok: true, value: { layout: REVENUE_LAYOUT } });
    expect(Object.keys(r.ok ? r.value : {})).toEqual(['sha256', 'format', 'fiscalYear', 'filename', 'layout', 'layoutName']);
  });

  it('refuses a stored-file reference that is not a sha256 with a known format', () => {
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { sha256: '../etc/passwd' }))).toEqual({ ok: false, error: 'file' });
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { sha256: 'A'.repeat(64) }))).toEqual({ ok: false, error: 'file' });
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { format: 'html' }))).toEqual({ ok: false, error: 'file' });
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { filename: '' }))).toEqual({ ok: false, error: 'file' });
  });

  it('refuses a bad year', () => {
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { fiscalYear: '20x6' }))).toEqual({ ok: false, error: 'year' });
  });

  it('refuses a column outside the 30 allowed, a missing one, a bad kind or header count', () => {
    const cases: Record<string, string>[] = [{ amount_plati_efectuate: '30' }, { name: 'abc' }, { name: '' }, { kind: 'other' }, { headerRows: '21' }, { headerRows: '-1' }];
    for (const extra of cases) {
      expect(readMappingForm(mapping(EXPENSE_LAYOUT, extra)), JSON.stringify(extra)).toMatchObject({ ok: false, error: 'layout' });
    }
  });

  it('refuses two fields on the same column, with validateLayout\'s message', () => {
    const r = readMappingForm(mapping(EXPENSE_LAYOUT, { amount_plati_efectuate: '6' }));
    expect(r).toMatchObject({ ok: false, error: 'layout' });
    expect(r.ok ? '' : r.message).toMatch(/column 6/);
  });

  it('reads an optional layout name of 1 to 100 characters, trimmed', () => {
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { layoutName: '  Șura Mare 2026 ' }))).toMatchObject({ ok: true, value: { layoutName: 'Șura Mare 2026' } });
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { layoutName: '   ' }))).toMatchObject({ ok: true, value: { layoutName: null } });
    expect(readMappingForm(mapping(EXPENSE_LAYOUT, { layoutName: 'x'.repeat(101) }))).toEqual({ ok: false, error: 'name' });
  });
});
