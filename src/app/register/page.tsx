import type { Metadata } from 'next';
import { AuthShell } from '../auth-shell';
import { RegisterForm } from './register-form';

/** An account form, not budget content: not indexed (D-029). */
export const metadata: Metadata = { title: 'Cont nou', robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <AuthShell tab="register">
      <RegisterForm />
    </AuthShell>
  );
}
