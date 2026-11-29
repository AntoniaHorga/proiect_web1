// Account field limits (D-017), without server-only imports, so forms can show them too.
export const NAME_MAX_LENGTH = 100;
/** RFC 5321: an address is at most 254 characters. */
export const EMAIL_MAX_LENGTH = 254;

const INT4_MAX = 2_147_483_647;

/** A user id from a form: plain digits, positive, within PostgreSQL integer; anything else is null. */
export function parseUserId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const id = Number(value);
  return id <= INT4_MAX ? id : null;
}
