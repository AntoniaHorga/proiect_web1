'use client';
// D-022: the header button that switches light / dark. The server already rendered the class from
// the cookie (no flash); the button writes the cookie and the class, without a reload.
import { useState } from 'react';
import { THEME_COOKIE, type Theme } from '../lib/theme';

const YEAR = 60 * 60 * 24 * 365;

/** Calls `read` when the theme class on <html> changes; returns the clean-up. For canvas charts that read the tokens. */
export function watchTheme(read: () => void): () => void {
  const observer = new MutationObserver(read);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? 'Temă întunecată' : 'Temă luminoasă';
  const switchTheme = () => {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=${YEAR}; SameSite=Lax${secure}`;
    document.documentElement.classList.toggle('dark', next === 'dark');
    setTheme(next);
  };
  return (
    <button
      type="button"
      onClick={switchTheme}
      aria-label={label}
      title={label}
      className="flex items-center gap-1.5 rounded-md border border-white/40 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
    >
      {next === 'dark' ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
          <path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z" />
        </svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
