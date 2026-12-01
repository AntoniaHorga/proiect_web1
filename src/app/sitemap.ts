// D-029: the public views and their ?an= for every published year other than the default one
// (the default year's URL has no ?an=, PATTERN-004). Read on each request: publishing changes it.
import type { MetadataRoute } from 'next';
import { siteUrl } from '../lib/site';
import { defaultYear, publishedYears } from '../server/published-years';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const years = await publishedYears();
  const others = years.filter((y) => y !== defaultYear(years));
  const paths = ['/', '/explorator', '/comparatii', '/audit'];
  for (const y of others) paths.push(`/?an=${y}`, `/explorator?an=${y}`, `/audit?an=${y}`);
  return paths.map((p) => ({ url: new URL(p, base).href }));
}
