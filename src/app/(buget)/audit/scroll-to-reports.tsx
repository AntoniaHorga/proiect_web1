'use client';
// DS-005: a click on a year link inside the page (the sticky bar, „← Înapoi la toți anii”, a card, the
// not-published notice) lands, after the navigation, at the top of the reports, just under the sticky bar.
// The links keep scroll={false} and the URL has no hash. The flag is module state because the page may
// remount while (buget)/loading.tsx streams the new year.
import { useEffect } from 'react';

let pending = false;

export function ScrollToReports({ urlKey }: { urlKey: string }) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('main a[href]') : null;
      if (link instanceof HTMLAnchorElement && new URL(link.href).pathname === '/audit') pending = true;
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (!pending) return;
    pending = false;
    const bar = document.querySelector<HTMLElement>('[data-testid="bara-comutatoare"]');
    const next = bar?.nextElementSibling;
    if (!bar || !next) return;
    const gap = parseFloat(getComputedStyle(bar.parentElement!).rowGap) || 0;
    window.scrollTo({ top: next.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - gap, behavior: 'instant' });
  }, [urlKey]);

  return null;
}
