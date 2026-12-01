// D-029 (plan "Cycle 8", review #3, #4, #9–#12, #25, #27): page titles and descriptions, canonical
// URLs, noindex, real 404s, robots.txt, sitemap.xml, images with a size, the favicon.
import { expect, test, type Page } from '@playwright/test';
import { E2E_ADMIN } from './fixtures';

const SUFFIX = ' · Explorator de buget local Șura Mare';

/** An attribute of the first match, null when the tag is absent (getAttribute alone would wait for it). */
const attr = async (page: Page, selector: string, name: string) => {
  const tag = page.locator(selector);
  return (await tag.count()) ? tag.first().getAttribute(name) : null;
};
const head = async (page: Page) => ({
  title: await page.title(),
  description: await attr(page, 'meta[name="description"]', 'content'),
  canonical: await attr(page, 'link[rel="canonical"]', 'href'),
  ogTitle: await attr(page, 'meta[property="og:title"]', 'content'),
  robots: await attr(page, 'meta[name="robots"]', 'content'),
});

test('every public page has its own title, a description, a canonical URL and Open Graph', async ({ page }) => {
  const pages: [string, RegExp, string][] = [
    ['/', /2025/, '/'],
    ['/?an=2024', /2024/, '/?an=2024'],
    ['/explorator?an=2025&domeniu=educatie_cultura&sel=65.02', /Educație/, '/explorator?domeniu=educatie_cultura'],
    ['/explorator?an=2024&view=economic&cod=51.02&titlu=20', /2024/, '/explorator?an=2024&view=economic&cod=51.02&titlu=20'],
    ['/comparatii?axa=sursa', /Surse de venit/i, '/comparatii?axa=sursa'],
    ['/cautare?q=iluminat', /iluminat/, '/cautare?q=iluminat'],
    ['/audit?an=2024', /2024/, '/audit?an=2024'],
  ];
  const titles = new Set<string>();
  for (const [path, inTitle, canonical] of pages) {
    await page.goto(path);
    const h = await head(page);
    expect(h.title, path).toMatch(inTitle);
    expect(h.title.endsWith(SUFFIX), path).toBe(true);
    expect(h.description?.length ?? 0, path).toBeGreaterThan(40);
    expect(new URL(h.canonical!).pathname + new URL(h.canonical!).search, path).toBe(canonical);
    expect(h.ogTitle, path).toBeTruthy();
    expect(h.robots, path).toBeNull();
    titles.add(h.title);
  }
  expect(titles.size).toBe(pages.length);
});

test('noindex on an unpublished year and on /login, /register, /admin', async ({ page, context }) => {
  for (const path of ['/?an=2030', '/explorator?an=2030', '/audit?an=2023', '/login', '/register']) {
    await page.goto(path);
    expect((await head(page)).robots, path).toMatch(/noindex/);
  }
  await page.goto('/login');
  await page.getByLabel('Adresă de Email').fill(E2E_ADMIN.email);
  await page.getByLabel('Parolă', { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await page.waitForURL('/');
  await page.goto('/admin');
  expect((await head(page)).robots).toMatch(/noindex/);
  await context.clearCookies();
});

test('a parameter that is not valid gets a real 404, with the Romanian page (review #4, #27)', async ({ request, page }) => {
  for (const path of ['/?an=abc', '/explorator?an=abc', '/comparatii?axa=xx', '/cautare?q=a&q=b', '/audit?an=abc', '/nuexista']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    expect(await res.text(), path).toContain('Pagina nu există');
  }
  await page.goto('/nuexista');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pagina nu există');
  await expect(page.getByRole('main').getByRole('link', { name: /Tablou de bord/ })).toHaveAttribute('href', '/');
  expect(await page.title()).toBe(`Pagina nu există${SUFFIX}`);
});

test('robots.txt keeps crawlers out of the API and the account pages; sitemap.xml lists the published years', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  for (const path of ['/api/', '/admin', '/login', '/register']) expect(robots).toContain(`Disallow: ${path}`);
  expect(robots).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!.replaceAll('&amp;', '&')));
  const paths = locs.map((u) => u.pathname + u.search);
  for (const p of ['/', '/explorator', '/comparatii', '/audit', '/?an=2024', '/?an=2022', '/explorator?an=2022', '/audit?an=2024']) expect(paths).toContain(p);
  expect(paths).not.toContain('/?an=2025');
  expect(paths.some((p) => p.startsWith('/api') || p.startsWith('/admin'))).toBe(false);
});

test('the logo and the hero have a size, the hero loads first; the favicon exists (review #9, #23, #27)', async ({ page, request }) => {
  await page.goto('/');
  const logo = page.getByRole('img', { name: 'Stema Comunei Șura Mare' });
  await expect(logo).toHaveAttribute('width', /\d+/);
  await expect(logo).toHaveAttribute('height', /\d+/);
  const hero = page.locator('main img').first();
  await expect(hero).toHaveAttribute('fetchpriority', 'high');
  await expect(hero).toHaveAttribute('width', /\d+/);
  const icon = await request.get('/icon.png');
  expect(icon.status()).toBe(200);
  expect((await icon.body()).byteLength).toBeLessThan(20_000);
});
