// The two upload forms of /admin (D-024). Pure: each reads only the fields it names (PATTERN-008);
// nothing the publication gate checks comes from the form (Q-009).
import { UPLOAD_LIMITS, type FileFormat } from './parse';
import {
  amountFieldsFor,
  CODE_FIELDS,
  LayoutError,
  validateLayout,
  type AmountField,
  type BudgetKind,
  type CodeField,
  type ColumnLayout,
} from './layout';

export type UploadFormError = 'file' | 'kind' | 'year';
export type MappingFormError = 'file' | 'year' | 'layout' | 'name';

export interface UploadInput {
  file: File;
  format: FileFormat;
  kind: BudgetKind;
  fiscalYear: number;
  filename: string;
}

export interface MappingInput {
  sha256: string;
  /** As posted; step 2 never uses it: the format is the stored original's (D-030, importStoredFile). */
  format: FileFormat;
  fiscalYear: number;
  filename: string;
  layout: ColumnLayout;
  /** Save the layout under this name; null: do not save. */
  layoutName: string | null;
}

export const MAX_LAYOUT_NAME_LENGTH = 100;
const MAX_HEADER_ROWS = 20;
const MAX_FILENAME_LENGTH = 255;

const text = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

function readKind(value: string): BudgetKind | null {
  return value === 'expense' || value === 'revenue' ? value : null;
}

/** Four digits, 2000 to 2100. */
function readFiscalYear(value: string): number | null {
  if (!/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= 2000 && year <= 2100 ? year : null;
}

export function formatOf(filename: string): FileFormat | null {
  const ext = /\.([a-z]+)$/i.exec(filename)?.[1]?.toLowerCase();
  return ext === 'xlsx' || ext === 'csv' ? ext : null;
}

/** A plain file name (no folders), as shown in /admin and stored as source_filename. */
function readFilename(value: string): string | null {
  const name = value.split(/[\\/]/).pop()!.trim();
  return name.length > 0 && name.length <= MAX_FILENAME_LENGTH ? name : null;
}

/** Step 1: the file, the kind and the year. */
export function readUploadForm(form: FormData): { ok: true; value: UploadInput } | { ok: false; error: UploadFormError } {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'file' };
  const filename = readFilename(file.name);
  const format = filename === null ? null : formatOf(filename);
  if (filename === null || format === null) return { ok: false, error: 'file' };
  const kind = readKind(text(form, 'kind'));
  if (kind === null) return { ok: false, error: 'kind' };
  const fiscalYear = readFiscalYear(text(form, 'fiscalYear'));
  if (fiscalYear === null) return { ok: false, error: 'year' };
  return { ok: true, value: { file, format, kind, fiscalYear, filename } };
}

/** A column index chosen in a select: 0 to 29 (D-024). */
function readColumn(value: string): number | undefined {
  if (!/^\d{1,2}$/.test(value)) return undefined;
  const column = Number(value);
  return column < UPLOAD_LIMITS.maxColumns ? column : undefined;
}

/** Step 2: the stored file, the year and the column of every field of the kind. */
export function readMappingForm(
  form: FormData,
): { ok: true; value: MappingInput } | { ok: false; error: MappingFormError; message?: string } {
  const sha256 = text(form, 'sha256');
  const format = text(form, 'format');
  const filename = readFilename(text(form, 'filename'));
  if (!/^[0-9a-f]{64}$/.test(sha256) || (format !== 'xlsx' && format !== 'csv') || filename === null) {
    return { ok: false, error: 'file' };
  }
  const fiscalYear = readFiscalYear(text(form, 'fiscalYear'));
  if (fiscalYear === null) return { ok: false, error: 'year' };

  const kind = readKind(text(form, 'kind'));
  const headerRows = /^\d{1,2}$/.test(text(form, 'headerRows')) ? Number(text(form, 'headerRows')) : -1;
  if (kind === null || headerRows < 0 || headerRows > MAX_HEADER_ROWS) return { ok: false, error: 'layout' };
  const codeFields: readonly CodeField[] = kind === 'expense' ? CODE_FIELDS : ['capitol', 'subcapitol', 'paragraf'];
  const codes: Partial<Record<CodeField, number>> = {};
  for (const field of codeFields) codes[field] = readColumn(text(form, `code_${field}`));
  const amounts: Partial<Record<AmountField, number>> = {};
  for (const field of amountFieldsFor(kind)) amounts[field] = readColumn(text(form, `amount_${field}`));
  const name = readColumn(text(form, 'name'));
  if ([...Object.values(codes), ...Object.values(amounts), name].some((c) => c === undefined)) {
    return { ok: false, error: 'layout' };
  }
  const layout: ColumnLayout = { kind, headerRows, codes, name: name!, amounts };
  try {
    validateLayout(layout);
  } catch (error) {
    if (error instanceof LayoutError) return { ok: false, error: 'layout', message: error.message };
    throw error;
  }

  const layoutName = text(form, 'layoutName').trim();
  if (layoutName.length > MAX_LAYOUT_NAME_LENGTH) return { ok: false, error: 'name' };
  return { ok: true, value: { sha256, format, fiscalYear, filename, layout, layoutName: layoutName === '' ? null : layoutName } };
}
