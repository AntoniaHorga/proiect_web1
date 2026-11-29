const ORIGIN = 'http://next-path.invalid';

/**
 * Where to go after login: only a path on this site (no open redirect), else the home page.
 * Control characters are refused: browsers strip tab, LF and CR, so `/\t/evil.example`
 * would become `//evil.example`.
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(next)) return '/';
  if (new URL(next, ORIGIN).origin !== ORIGIN) return '/';
  return next;
}
