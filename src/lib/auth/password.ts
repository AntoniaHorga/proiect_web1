// Password hashing (D-006) and the password rule (D-017).
import bcrypt from 'bcryptjs';
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH } from './password-rule';

export { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH };
const BCRYPT_COST = 12;

export type PasswordProblem = 'too_short' | 'too_long';

export class PasswordPolicyError extends Error {
  constructor(readonly code: PasswordProblem) {
    super(code === 'too_short' ? `password shorter than ${MIN_PASSWORD_LENGTH} characters` : `password longer than ${MAX_PASSWORD_BYTES} bytes`);
    this.name = 'PasswordPolicyError';
  }
}

/** The minimum counts characters (code points); the maximum counts UTF-8 bytes. */
export function checkPassword(password: string): PasswordProblem | null {
  if ([...password].length < MIN_PASSWORD_LENGTH) return 'too_short';
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) return 'too_long';
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const problem = checkPassword(password);
  if (problem) throw new PasswordPolicyError(problem);
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
