// npm run db:seed-admin — creates the first admin from ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME.
// An existing account with that email is left unchanged.
import { createDb } from '../src/db/client';
import { loadEnv, requireEnv } from '../src/db/env';
import { seedAdmin } from '../src/lib/auth/users';

loadEnv();
const { db, pool } = createDb(requireEnv('DATABASE_URL'));
try {
  const email = requireEnv('ADMIN_EMAIL');
  const outcome = await seedAdmin(db, { email, password: requireEnv('ADMIN_PASSWORD'), name: requireEnv('ADMIN_NAME') });
  console.log(outcome === 'created' ? `admin ${email} created` : `${email} already exists, left unchanged`);
} finally {
  await pool.end();
}
