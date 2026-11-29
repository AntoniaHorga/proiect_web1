// The password rule (D-017), without bcrypt, so browser code can show it too.
export const MIN_PASSWORD_LENGTH = 8;
/** bcrypt reads at most 72 bytes; a longer password is refused, never cut. */
export const MAX_PASSWORD_BYTES = 72;
