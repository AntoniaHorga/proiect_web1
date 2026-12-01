// D-029: the site's own URL, names and the metadata every page shares.
import type { Metadata } from 'next';

export const SITE_NAME = 'Explorator de buget local Șura Mare';

/** On Vercel the production domain Vercel sets; elsewhere the local server. */
export function siteUrl(env: Record<string, string | undefined> = process.env): URL {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return new URL(host ? `https://${host}` : 'http://localhost:3000');
}

/**
 * Title, description, canonical (a PATTERN-004 path) and Open Graph of one page; `index: false`
 * for a page search engines must not keep (an unpublished year, the account pages).
 */
export function pageMetadata(p: { title: string; description: string; path?: string; index?: boolean }): Metadata {
  return {
    title: p.title,
    description: p.description,
    ...(p.path ? { alternates: { canonical: p.path } } : {}),
    openGraph: { title: p.title, description: p.description, ...(p.path ? { url: p.path } : {}), siteName: SITE_NAME, locale: 'ro_RO', type: 'website' },
    ...(p.index === false ? { robots: { index: false, follow: false } } : {}),
  };
}
