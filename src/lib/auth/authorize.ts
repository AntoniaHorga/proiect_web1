// The role check behind every protected page and Server Action (D-017).
export type Role = 'user' | 'admin';

/** `login`: a visitor (no session) must log in. `forbidden`: logged in, but the role is not enough. */
export function authorize(user: { role: Role } | null, required: Role): 'ok' | 'login' | 'forbidden' {
  if (!user) return 'login';
  if (required === 'admin' && user.role !== 'admin') return 'forbidden';
  return 'ok';
}
