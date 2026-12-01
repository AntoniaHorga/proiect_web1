import type { Metadata } from 'next';
import { safeNextPath } from '../../lib/auth/next-path';
import { AuthShell } from '../auth-shell';
import { LoginForm } from './login-form';

/** Every ?next= variant is the same form: not indexed (SEO review of PR #14). */
export const metadata: Metadata = { title: 'Autentificare', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { next, registered } = await searchParams;
  return (
    <AuthShell tab="login">
      {registered === '1' && (
        <p role="status" className="mb-4 rounded-md border-l-3 border-finance-positive bg-finance-positive-bg px-3 py-2 text-sm text-finance-positive">
          Cont creat! Te rugăm să te autentifici.
        </p>
      )}
      <LoginForm next={safeNextPath(next)} />
    </AuthShell>
  );
}
