// User-facing texts for refused passwords (D-017), shared by registration and admin reset.
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH, type PasswordProblem } from '../lib/auth/password';

export function passwordMessage(code: PasswordProblem): string {
  return code === 'too_short'
    ? `Parola trebuie să aibă cel puțin ${MIN_PASSWORD_LENGTH} caractere.`
    : `Parola poate avea cel mult ${MAX_PASSWORD_BYTES} de octeți (o literă cu diacritice ocupă 2).`;
}

/** The state a form action returns: an error, a success or a neutral notice to show, and the values to keep. */
export interface FormState {
  error?: string;
  success?: string;
  info?: string;
  values?: Record<string, string>;
}
