// User-facing texts of the upload (D-024), in Romanian only; the parser's English message goes to
// the server log, never to the screen (user, 2026-11-30). Rows and columns as Excel shows them.
import { columnLetter, type CodeField } from '../../lib/budget/layout';
import { BudgetParseError, MAX_UNZIPPED_BYTES, UPLOAD_LIMITS, UploadLimitError, type ParseProblem, type UploadLimitCode } from '../../lib/budget/parse';

const LIMIT: Record<UploadLimitCode, string> = {
  too_large: `Fișierul are mai mult de ${UPLOAD_LIMITS.maxBytes / 1024 / 1024} MB.`,
  not_xlsx: 'Fișierul nu este un registru XLSX valid.',
  too_many_rows: `Foaia declară mai mult de ${UPLOAD_LIMITS.maxRows} de rânduri.`,
  too_many_columns: `Foaia declară mai mult de ${UPLOAD_LIMITS.maxColumns} de coloane.`,
  too_many_cells: `Fișierul are mai mult de ${UPLOAD_LIMITS.maxRows * UPLOAD_LIMITS.maxColumns} de celule.`,
  too_large_unzipped: `Fișierul are mai mult de ${MAX_UNZIPPED_BYTES / 1024 / 1024} MB după dezarhivare.`,
  too_many_lines: `Fișierul are mai mult de ${UPLOAD_LIMITS.maxLines} de linii de buget.`,
};

const CODE: Record<CodeField, string> = {
  capitol: 'capitol valid (patru cifre)',
  subcapitol: 'subcapitol valid (două cifre)',
  paragraf: 'paragraf valid (două cifre)',
  titlu: 'titlu valid (două cifre)',
  articol: 'articol valid (două cifre)',
  alineat: 'alineat valid (două cifre)',
};

function problemText(p: ParseProblem | undefined): string {
  switch (p?.kind) {
    case 'not_utf8':
      return 'Fișierul CSV nu este în UTF-8. Salvează-l din Excel ca „CSV UTF-8” și încarcă-l din nou';
    case 'no_sheet':
      return 'Fișierul nu are nicio foaie cu date';
    case 'invalid_code':
      return `„${p.value}” nu este un cod de ${CODE[p.field]}`;
    case 'invalid_amount':
      return `„${p.value}” nu este o sumă în lei întregi`;
    case 'no_code_first_row':
      return 'primul rând de date nu are un cod bugetar';
    case 'amounts_twice':
      return 'două fragmente ale aceleiași linii au sume';
    case 'too_many_totals':
      return `fișierul are mai mult de ${p.max} rânduri de total „${p.code}”`;
    case 'wrong_total_count':
      return `Fișierul trebuie să aibă ${p.expected} ${p.expected === 1 ? 'rând' : 'rânduri'} de total „${p.code}”; are ${p.found}`;
    default:
      return 'Fișierul nu poate fi citit cu această mapare';
  }
}

/** A refused file as Romanian sentences; null for an error that is not about the file. */
export function fileErrorMessage(error: unknown): string | null {
  if (error instanceof UploadLimitError) return LIMIT[error.code];
  if (!(error instanceof BudgetParseError)) return null;
  console.warn(`upload refused: ${error.message}`);
  const text = problemText(error.problem);
  if (error.row === undefined) return `${text}. Verifică fișierul și maparea coloanelor.`;
  const where = `Rândul ${error.row + 1}${error.column === undefined ? '' : `, coloana ${columnLetter(error.column)}`}`;
  return `${where}: ${text}. Verifică maparea coloanelor.`;
}

export const UPLOAD_FORM_ERROR = {
  file: 'Alege un fișier .xlsx sau .csv.',
  kind: 'Alege tipul fișierului: cheltuieli sau venituri.',
  year: 'Anul trebuie să fie între 2000 și 2100.',
} as const;

/** Where /admin leaves room for step 2 (a full-width card, DS-007 mock). */
export const MAPPING_SLOT = 'pasul-2';
