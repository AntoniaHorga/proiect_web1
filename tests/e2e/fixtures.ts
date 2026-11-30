import { createDb } from '../../src/db/client';
import { loadEnv, requireEnv } from '../../src/db/env';

/** Test-only admin of the *_test database; not a real credential. */
export const E2E_ADMIN = { email: 'admin@e2e.test', password: 'parola-admin-e2e', name: 'Administrator E2E' };
export const E2E_EMAIL_DOMAIN = '@e2e.test';

export function connectE2eDb() {
  loadEnv();
  const url = requireEnv('TEST_DATABASE_URL');
  if (!new URL(url).pathname.endsWith('_test')) throw new Error('TEST_DATABASE_URL must end in _test');
  return createDb(url);
}

/** The real files imported and published into the *_test database for the budget screens. */
export const RAW_FILES = [2022, 2024, 2025].flatMap((year) => [
  { filename: `cheltuieli${year}.xlsx`, kind: 'expense' as const, year },
  { filename: `venituri${year}.xlsx`, kind: 'revenue' as const, year },
]);
