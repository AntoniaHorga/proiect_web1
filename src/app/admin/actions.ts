'use server';
// D-013: the admin resets a user's password. The action checks the role itself (D-017).
import { PasswordPolicyError } from '../../lib/auth/password';
import { resetPassword } from '../../lib/auth/users';
import { getDb } from '../../server/db';
import { requireRole } from '../../server/guard';
import { type FormState, passwordMessage } from '../auth-messages';

export async function resetPasswordAction(userId: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireRole('admin', '/admin');
  // Changing one's own password is not part of D-013 (the admin row has no form in DS-007).
  if (!Number.isInteger(userId) || userId === admin.id) return { error: 'Această parolă nu poate fi resetată aici.' };
  try {
    const found = await resetPassword(getDb(), userId, String(formData.get('password') ?? ''));
    if (!found) return { error: 'Utilizatorul nu mai există.' };
  } catch (error) {
    if (error instanceof PasswordPolicyError) return { error: passwordMessage(error.code) };
    throw error;
  }
  return { success: 'Parola a fost resetată. Sesiunile utilizatorului au fost închise.' };
}
