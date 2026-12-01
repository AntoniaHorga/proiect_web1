// D-029: crawlers stay out of the API, the account pages and /admin; the sitemap lists the public views.
import type { MetadataRoute } from 'next';
import { siteUrl } from '../lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin', '/login', '/register'] },
    sitemap: new URL('/sitemap.xml', siteUrl()).href,
  };
}
