'use server';
// D-025: a logged-in user adds an annotation on an explorer node; it stays pending until an admin
// decides. The role is checked here (PATTERN-006); the form carries only the node and the text.
import { addAnnotation, readAnnotationForm } from '../../../db/annotations';
import { ANNOTATION_MAX_LENGTH, ANNOTATION_MIN_LENGTH } from '../../../lib/annotations';
import { getDb } from '../../../server/db';
import { requireRole } from '../../../server/guard';
import type { FormState } from '../../auth-messages';

const REFUSED = {
  too_short: `Scrie cel puțin ${ANNOTATION_MIN_LENGTH} caractere.`,
  too_long: `Textul poate avea cel mult ${ANNOTATION_MAX_LENGTH} de caractere.`,
  node_not_found: 'Această linie de buget nu mai există în anul ales.',
} as const;

export async function addAnnotationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireRole('user', '/explorator');
  const input = readAnnotationForm(formData);
  if (input === null) return { error: REFUSED.node_not_found };
  const outcome = await addAnnotation(getDb(), user.id, input.node, input.text);
  if (!outcome.added) return { error: REFUSED[outcome.reason], values: { text: input.text } };
  return { success: 'Adnotarea a fost trimisă spre moderare. Apare public după aprobarea administratorului.' };
}
