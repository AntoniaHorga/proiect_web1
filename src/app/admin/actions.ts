'use server';
// D-013: the admin resets a user's password; D-004/D-018: the admin publishes a batch.
// Every action checks the role itself (D-017, PATTERN-006).
import { revalidatePath } from 'next/cache';
import { publishBatch, readPublishForm } from '../../db/publish';
import { parseUserId } from '../../lib/auth/account-rule';
import { PasswordPolicyError } from '../../lib/auth/password';
import { resetPassword } from '../../lib/auth/users';
import { MAX_JUSTIFICATION_LENGTH, MIN_JUSTIFICATION_LENGTH } from '../../lib/budget/reconcile';
import { getDb } from '../../server/db';
import { requireRole } from '../../server/guard';
import { type FormState, passwordMessage } from '../auth-messages';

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
