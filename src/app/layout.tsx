import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { getCurrentUser } from '../server/guard';
import { readTheme, THEME_COOKIE } from '../lib/theme';
import { logoutAction } from './auth-actions';
import { HeaderLink, NavLinks } from './nav-links';
import { ThemeToggle } from './theme-toggle';
import './globals.css';

export const metadata: Metadata = {
  title: 'Explorator de buget local — Comuna Șura Mare',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  // D-022: the theme class comes with the first HTML, so the page never flashes the wrong theme.
  const theme = readTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="ro" className={theme === 'dark' ? 'dark' : undefined}>
      <body className="min-h-screen">
        <header className="bg-brand-primary-fixed text-white border-b-3 border-brand-gold-fixed shadow-brand px-6">
          <div className="mx-auto flex min-h-19 max-w-7xl flex-wrap items-center justify-between gap-4 py-2">
            <a href="/" className="flex items-center gap-3 text-white no-underline">
              <img src="/images/stema-sura-mare.png" alt="Stema Comunei Șura Mare" className="h-12 w-auto" />
              <div>
                <div className="text-base leading-tight font-extrabold">COMUNA ȘURA MARE</div>
                <div className="mt-0.5 text-xs font-bold tracking-wide text-brand-gold-fixed">EXPLORATOR DE BUGET LOCAL</div>
              </div>
            </a>
            <NavLinks />
            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle initial={theme} />
              {user ? (
                <>
                  {user.role === 'admin' && (
                    <HeaderLink href="/admin">Administrare</HeaderLink>
                  )}
                  <span className="max-w-64 truncate text-sm font-semibold" title={user.name}>
                    {user.name}
                  </span>
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="rounded-md border border-border-default bg-bg-surface px-3 py-2 text-xs font-bold text-fg-default"
                    >
                      Ieșire
                    </button>
                  </form>
                </>
              ) : (
                <a
                  href="/login"
                  className="rounded-md border border-border-default bg-bg-surface px-3 py-2 text-xs font-bold text-fg-default no-underline"
                >
                  Cont
                </a>
              )}
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
