'use server';
// D-013: the admin resets a user's password; D-004/D-018: the admin publishes a batch;
// D-024: the two upload steps; D-025: annotation moderation.
// Every action checks the role itself (D-017, PATTERN-006).
import { revalidatePath } from 'next/cache';
import { moderateAnnotation, readModerationForm } from '../../db/annotations';
import { publishBatch, readPublishForm } from '../../db/publish';
import { importStoredFile, storeUpload } from '../../db/upload';
import type { BudgetKind } from '../../lib/budget/layout';
import type { FilePreview, FileFormat } from '../../lib/budget/parse';
import { readMappingForm, readUploadForm } from '../../lib/budget/upload-form';
import { getFileStorage } from '../../server/file-storage';
import { parseUserId } from '../../lib/auth/account-rule';
import { PasswordPolicyError } from '../../lib/auth/password';
import { resetPassword } from '../../lib/auth/users';
import { MAX_JUSTIFICATION_LENGTH, MIN_JUSTIFICATION_LENGTH } from '../../lib/budget/reconcile';
import { getDb } from '../../server/db';
import { requireRole } from '../../server/guard';
import { type FormState, passwordMessage } from '../auth-messages';
import { fileErrorMessage, UPLOAD_FORM_ERROR } from './upload-messages';

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole('admin', '/admin');
  // A hidden field, not a bound argument: with .bind() the no-JavaScript post never got a response.
  const userId = parseUserId(formData.get('userId'));
  // Changing one's own password is not part of D-013 (the admin row has no form in DS-007).
  if (userId === null || userId === admin.id) return { error: 'Această parolă nu poate fi resetată aici.' };
  try {
    const found = await resetPassword(getDb(), userId, String(formData.get('password') ?? ''));
    if (!found) return { error: 'Utilizatorul nu mai există.' };
  } catch (error) {
    if (error instanceof PasswordPolicyError) return { error: passwordMessage(error.code) };
    throw error;
  }
  return { success: 'Parola a fost resetată. Sesiunile utilizatorului au fost închise.' };
}

const PUBLISH_REFUSED = {
  not_found: 'Importul nu mai există.',
  not_reconciled: 'Importul nu este în starea „reconciliat” (poate a fost deja publicat).',
  justification_required: `Discrepanța cere o justificare de cel puțin ${MIN_JUSTIFICATION_LENGTH} de caractere.`,
  justification_too_long: `Justificarea poate avea cel mult ${MAX_JUSTIFICATION_LENGTH} de caractere.`,
} as const;

/** Q-009: the form carries only the batch id and the justification; the status comes from the database. */
export async function publishBatchAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole('admin', '/admin');
  const input = readPublishForm(formData);
  if (input === null) return { error: PUBLISH_REFUSED.not_found };
  const outcome = await publishBatch(getDb(), input.importId, input.justification);
  if (!outcome.published) return { error: PUBLISH_REFUSED[outcome.reason], values: { justification: input.justification } };
  revalidatePath('/admin');
  return { success: 'Importul a fost publicat.' };
}

/** Step 1's result: the stored original and its first rows, for the mapping of step 2. */
export interface StoredUpload {
  sha256: string;
  format: FileFormat;
  kind: BudgetKind;
  fiscalYear: number;
  filename: string;
  bytes: number;
  preview: FilePreview;
}

export interface UploadState {
  error?: string;
  stored?: StoredUpload;
}

/** D-024 step 1: the limits, then the original stored for audit (D-016), then the preview. */
export async function uploadFileAction(_prev: UploadState, formData: FormData): Promise<UploadState> {
  await requireRole('admin', '/admin');
  const input = readUploadForm(formData);
  if (!input.ok) return { error: UPLOAD_FORM_ERROR[input.error] };
  const { file, format, kind, fiscalYear, filename } = input.value;
  try {
    const { sha256, preview } = await storeUpload(getFileStorage(), new Uint8Array(await file.arrayBuffer()), format);
    return { stored: { sha256, format, kind, fiscalYear, filename, bytes: file.size, preview } };
  } catch (error) {
    const message = fileErrorMessage(error);
    if (message === null) throw error;
    return { error: message };
  }
}

const MAPPING_FORM_ERROR = {
  file: 'Fișierul încărcat nu mai este disponibil. Încarcă-l din nou.',
  year: UPLOAD_FORM_ERROR.year,
  layout: 'Fiecare câmp are nevoie de o coloană diferită.',
  name: 'Numele layout-ului poate avea cel mult 100 de caractere.',
} as const;

/** D-024 step 2: the stored file parsed with the admin's layout, reconciled, never published. */
export async function importMappedAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole('admin', '/admin');
  const input = readMappingForm(formData);
  if (!input.ok) {
    if (input.message) console.warn(`mapping refused: ${input.message}`);
    return { error: MAPPING_FORM_ERROR[input.error] };
  }
  try {
    const outcome = await importStoredFile(getDb(), getFileStorage(), input.value);
    if (!outcome.imported) {
      if (outcome.reason === 'file_missing' || outcome.reason === 'name_mismatch') return { error: MAPPING_FORM_ERROR.file };
      if (outcome.reason === 'name_taken') return { error: 'Există deja un layout cu acest nume; alege alt nume.' };
      return { error: 'Acest fișier a fost deja importat; raportul lui este în lista de mai jos.' };
    }
  } catch (error) {
    const message = fileErrorMessage(error);
    if (message === null) throw error;
    return { error: message };
  }
  revalidatePath('/admin');
  return { success: 'Fișierul a fost importat și reconciliat. Raportul și publicarea sunt în lista de mai jos.' };
}

/** D-025: approve or reject a pending annotation, once; the form carries only the id and the decision. */
export async function moderateAnnotationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole('admin', '/admin');
  const input = readModerationForm(formData);
  const done = input !== null && (await moderateAnnotation(getDb(), admin.id, input.id, input.decision));
  revalidatePath('/admin');
  revalidatePath('/explorator');
  return done ? { success: 'Decizia a fost salvată.' } : { error: 'Adnotarea nu mai este în așteptare.' };
}
