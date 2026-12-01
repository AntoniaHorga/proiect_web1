// DS-006: the card with the Login / Register tabs and the civic info panel.
import type { ReactNode } from 'react';
import Image from 'next/image';
import townHall from '../../public/images/primarie.jpg';

const tabClass = (active: boolean) =>
  `flex-1 rounded-md px-3 py-2 text-center text-sm font-semibold no-underline duration-150 ${
    active ? 'bg-bg-surface text-brand-primary shadow-sm' : 'text-fg-muted hover:text-fg-default'
  }`;

export function AuthShell({ tab, children }: { tab: 'login' | 'register'; children: ReactNode }) {
  return (
    <main className="mx-auto my-10 grid max-w-5xl items-center gap-8 px-6 pb-16 md:grid-cols-[1.15fr_1fr]">
      <section className="rounded-xl border border-border-default bg-bg-surface p-8 shadow-md">
        <nav className="mb-6 flex rounded-lg bg-bg-surface-subtle p-1" aria-label="Autentificare sau cont nou">
          <a href="/login" className={tabClass(tab === 'login')} aria-current={tab === 'login' ? 'page' : undefined}>
            Conectare (Login)
          </a>
          <a href="/register" className={tabClass(tab === 'register')} aria-current={tab === 'register' ? 'page' : undefined}>
            Cont Nou (Înregistrare)
          </a>
        </nav>
        {children}
      </section>

      <aside className="flex flex-col gap-4">
        <div className="relative h-40 overflow-hidden rounded-xl border border-border-default">
          <Image src={townHall} alt="Sediul Primăriei Comunei Șura Mare" sizes="(min-width: 1024px) 24rem, 100vw" className="block h-full w-full object-cover" />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-b from-brand-primary-fixed/15 from-20% to-brand-primary-fixed/90 px-4 py-3.5 text-white">
            <span className="text-xs font-bold text-brand-gold-fixed">COMUNA ȘURA MARE & HAMBA</span>
            <h2 className="text-lg leading-tight font-extrabold">Dialog civic deschis pe bugetul local</h2>
          </div>
        </div>
        <InfoCard title="Adnotări pe Linii de Buget" icon={<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />}>
          Poți adăuga întrebări și comentarii pe orice linie de buget din Șura Mare și Hamba.
        </InfoCard>
        <InfoCard
          title="Securitate & Confidențialitate"
          icon={
            <>
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </>
          }
        >
          Autentificare securizată cu cookie-uri HTTP-only și parole hash-uite cu bcrypt, fără dependențe terțe OAuth.
        </InfoCard>
      </aside>
    </main>
  );
}

function InfoCard({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-lg border border-border-default bg-bg-surface p-4">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5.5 shrink-0 fill-none stroke-current stroke-2 text-brand-primary"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icon}
      </svg>
      <div>
        <h3 className="mb-0.5 text-sm font-bold">{title}</h3>
        <p className="text-xs text-fg-muted">{children}</p>
      </div>
    </div>
  );
}

export const inputClass =
  'rounded-md border border-border-default bg-bg-surface px-3.5 py-2.5 text-sm text-fg-default placeholder:text-fg-subtle focus:border-brand-primary-fixed';
export const labelClass = 'text-sm font-semibold text-fg-default';
export const submitClass =
  'mt-2 w-full rounded-md bg-brand-primary-fixed p-3 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50';

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 rounded-md border-l-3 border-finance-critical bg-finance-critical-bg px-3 py-2 text-sm text-finance-critical">
      {message}
    </p>
  );
}
