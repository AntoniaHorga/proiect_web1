// D-024: the two steps of an upload. Step 1 checks the limits and stores the original for audit
// (D-016); step 2 reads it back by its sha256, imports it with the admin's layout (status
// `reconciled`, never published) and saves the layout when it is named.
import { createHash } from 'node:crypto';
import { TransactionRollbackError } from 'drizzle-orm';
import { previewFile, UPLOAD_LIMITS, UploadLimitError, type FilePreview, type FileFormat } from '../lib/budget/parse';
import { checkXlsxCells } from '../lib/budget/xlsx-cells';
import { formatOf, type MappingInput } from '../lib/budget/upload-form';
import { CONTENT_TYPE, originalFileKey, type FileStorageService } from '../server/file-storage';
import type { Db, Tx } from './client';
import { importBudgetFile, type ImportInput, type ImportOutcome } from './import';
import { saveLayout } from './layouts';

/** Throws UploadLimitError / BudgetParseError before anything is stored. */
/** The checks that need no SheetJS: size and ZIP signature (in previewFile too), then the cell count of an XLSX. */
async function checkBeforeReading(data: Uint8Array, format: FileFormat): Promise<void> {
  if (format !== 'xlsx' || data.byteLength > UPLOAD_LIMITS.maxBytes) return; // previewFile/parse refuse it
  if (![0x50, 0x4b, 0x03, 0x04].every((byte, i) => data[i] === byte)) {
    throw new UploadLimitError('not_xlsx', 'the file is not an XLSX workbook (no ZIP signature)');
  }
  await checkXlsxCells(data);
}

export async function storeUpload(storage: FileStorageService, data: Uint8Array, format: FileFormat): Promise<{ sha256: string; preview: FilePreview }> {
  await checkBeforeReading(data, format);
  const preview = previewFile(data, format);
  const sha256 = createHash('sha256').update(data).digest('hex');
  await storage.put(originalFileKey(sha256, format), data, CONTENT_TYPE[format]);
  return { sha256, preview };
}

export type StoredImportOutcome = ImportOutcome | { imported: false; reason: 'file_missing' | 'name_mismatch' | 'name_taken' };

/**
 * Parse errors throw (BudgetParseError, UploadLimitError); the layout is saved in the same
 * transaction as the import, so a file that does not parse with it, or was already imported, saves nothing.
 */
export async function importStoredFile(db: Db | Tx, storage: FileStorageService, input: MappingInput): Promise<StoredImportOutcome> {
  // D-030: the format is the stored original's, never the posted one; the file name must end in its
  // extension, so the /audit download (format from source_filename, D-026) serves what was stored.
  const format = formatOf(input.filename);
  const data = format === null ? null : await storage.get(originalFileKey(input.sha256, format));
  if (data === null || format === null) {
    const other = await Promise.all((['xlsx', 'csv'] as const).map((f) => storage.get(originalFileKey(input.sha256, f))));
    return { imported: false, reason: other.some((d) => d !== null) ? 'name_mismatch' : 'file_missing' };
  }
  await checkBeforeReading(data, format);
  let outcome: StoredImportOutcome | undefined;
  try {
    await db.transaction(async (tx) => {
      if (input.layoutName !== null) {
        const saved = await saveLayout(tx, input.layoutName, input.layout);
        if (!saved.saved) {
          outcome = { imported: false, reason: 'name_taken' };
          return;
        }
      }
      outcome = await importBudgetFile(tx, { data, filename: input.filename, format, fiscalYear: input.fiscalYear, layout: input.layout });
      // A file already imported saves no layout either (security review of PR #14).
      if (!outcome.imported) tx.rollback();
    });
  } catch (error) {
    if (!(error instanceof TransactionRollbackError)) throw error;
  }
  return outcome!;
}

/**
 * npm run db:import (D-026): stores the original through FileStorageService under its sha256,
 * then imports it. A file already imported with this parser version creates no second batch
 * (importBudgetFile skips it); storing the same content again is harmless.
 */
export async function importOriginal(db: Db | Tx, storage: FileStorageService, input: ImportInput): Promise<ImportOutcome> {
  const sha256 = createHash('sha256').update(input.data).digest('hex');
  await storage.put(originalFileKey(sha256, input.format), input.data, CONTENT_TYPE[input.format]);
  return importBudgetFile(db, input);
}
