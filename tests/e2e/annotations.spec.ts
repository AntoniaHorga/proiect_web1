// Annotations (D-025): a logged-in user writes on the node selected in the DS-002 panel; it is
// public only after an admin approves it in /admin (DS-007). Text is shown as text (XSS).
import { expect, test, type Browser, type Page } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { annotations, users } from '../../src/db/schema';
import { connectE2eDb, E2E_ADMIN, E2E_EMAIL_DOMAIN } from './fixtures';

const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}${E2E_EMAIL_DOMAIN}`;
const NODE = '/explorator?an=2025&domeniu=educatie_cultura&sel=65.02';

async function register(page: Page, name: string, email: string, password: string) {
  await page.goto('/register');
  await page.getByLabel('Nume complet').fill(name);
  await page.getByLabel('Adresă de Email').fill(email);
  await page.getByLabel('Parolă (minim 8 caractere)').fill(password);
  await page.getByRole('button', { name: 'Creează cont' }).click();
  await expect(page).toHaveURL(/\/login\?registered=1$/);
}

async function loggedIn(browser: Browser, email: string, password: string, next: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Adresă de Email').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await expect(page).toHaveURL(new RegExp(next.replace(/[/?.]/g, '\\$&').split('&')[0]!));
  return page;
}

const section = (page: Page) => page.getByRole('region', { name: /Adnotări și întrebări/ });

test('a visitor reads the section and gets a login link back to the same node, no form', async ({ page }) => {
  await page.goto(NODE);
  const s = section(page);
  await expect(s).toBeVisible();
  await expect(s.getByRole('textbox')).toHaveCount(0);
  const link = s.getByRole('link', { name: /Autentifică-te/ });
  await expect(link).toHaveAttribute('href', `/login?next=${encodeURIComponent(NODE)}`);
  // SEO review of PR #14 (user, 2026-12-01): crawlers do not follow it, and /login is not indexed.
  await expect(link).toHaveAttribute('rel', 'nofollow');
  await link.click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

// SEO review of PR #14 (user, 2026-12-01): every table row links to its node (sel=), so the
// annotations of any line, a line with 0 payments too, are in the HTML a crawler reads.
const ZERO_PARENT = '/explorator?an=2025&domeniu=asistenta_sociala_sanatate';
const ZERO = { fiscalYear: 2025, view: 'functional', domeniu: 'asistenta_sociala_sanatate', cod: '66.02' } as const;

test('a row links to its node; the served HTML of that page has its approved annotations, dated', async ({ browser }) => {
  const email = uniqueEmail('rand');
  const anon = await browser.newPage();
  await register(anon, 'Rand Test', email, 'parola-rand-1');
  const marker = `z${Date.now()}`;
  const { db, pool } = connectE2eDb();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  await db.insert(annotations).values({ ...ZERO, userId: user!.id, body: `${marker} De ce nu s-a plătit nimic la sănătate?`, status: 'approved' });
  await pool.end();

  // The HTML as served (what a crawler reads): the row of the line with 0 payments links to its node…
  const parent = await (await anon.request.get(ZERO_PARENT)).text();
  const href = `${ZERO_PARENT}&sel=66.02#adnotari`;
  expect(parent).toContain(`href="${href.replace(/&/g, '&amp;')}"`);
  // …and that page has its approved annotation, with a machine-readable date.
  const target = await (await anon.request.get(href)).text();
  expect(target).toContain(marker);
  expect(target).toMatch(/<time [^>]*datetime="\d{4}-\d{2}-\d{2}T[^"]+"[^>]*>/i);

  // In the browser: the row, its link with the count, and the panel on that node.
  await anon.goto(ZERO_PARENT);
  const row = anon.getByRole('region', { name: /Tabel:/ }).getByRole('row').filter({ hasText: '66.02' });
  await expect(row).toContainText('nu apare în treemap');
  await row.getByRole('link', { name: 'Adnotări (1)' }).click();
  await expect(anon).toHaveURL(/sel=66\.02/);
  await expect(section(anon)).toContainText(marker);
});

test('with JavaScript, a row link selects its node in the panel', async ({ page }) => {
  await page.goto(ZERO_PARENT);
  const panel = page.getByRole('complementary', { name: 'Detalii' });
  await expect(panel.getByRole('heading', { level: 2 })).not.toHaveText(/s[aă]n[aă]tate/i);
  await page.getByRole('region', { name: /Tabel:/ }).getByRole('row').filter({ hasText: '66.02' }).getByRole('link', { name: /^Adnotări/ }).click();
  await expect(page).toHaveURL(/sel=66\.02/);
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText(/s[aă]n[aă]tate/i);
});

test('pending until approved; shown as text; a user cannot moderate', async ({ browser }) => {
  const email = uniqueEmail('adnotare');
  const anon = await browser.newPage();
  await register(anon, 'Ioana Adnotare', email, 'parola-adnotare-1');
  const marker = `m${Date.now()}`;
  const text = `<script>window.__xss = 1</script><b>${marker}</b> Când se termină lucrările la școală?`;

  // The user writes on the selected node; it is not public yet.
  const user = await loggedIn(browser, email, 'parola-adnotare-1', NODE);
  await section(user).getByLabel('Adaugă o întrebare sau un comentariu').fill(text);
  await section(user).getByRole('button', { name: 'Trimite' }).click();
  await expect(section(user).getByRole('status')).toHaveText(/trimisă spre moderare/);
  await anon.goto(NODE);
  await expect(section(anon)).not.toContainText(marker);

  // The admin sees it in the queue, as text.
  const admin = await loggedIn(browser, E2E_ADMIN.email, E2E_ADMIN.password, '/admin');
  const item = admin.getByRole('listitem').filter({ hasText: marker });
  await expect(item).toContainText('Ioana Adnotare');
  await expect(item).toContainText('65.02');
  await expect(item).toContainText(`<script>window.__xss = 1</script><b>${marker}</b>`);

  // The approve form's fields as the server renders them (after hydration React drops the
  // $ACTION_* fields, so they are read from the admin's session without JavaScript).
  const noJs = await (await browser.newContext({ javaScriptEnabled: false, storageState: await admin.context().storageState() })).newPage();
  await noJs.goto('/admin');
  const approveForm = noJs.getByRole('listitem').filter({ hasText: marker }).locator('form').filter({ has: noJs.getByRole('button', { name: /Aprobă/ }) });
  const fields = await approveForm.evaluate((f: HTMLFormElement) => Object.fromEntries([...new FormData(f).entries()].map(([k, v]) => [k, String(v)])));
  expect(Object.keys(fields).some((k) => k.startsWith('$ACTION'))).toBe(true);

  // The user posts them: refused, still pending.
  const origin = new URL(admin.url()).origin;
  await user.request.post('/admin', { multipart: fields, headers: { Origin: origin }, maxRedirects: 0 });
  await anon.goto(NODE);
  await expect(section(anon)).not.toContainText(marker);

  // Control: the same request from the admin approves it (the request shape is valid).
  await admin.request.post('/admin', { multipart: fields, headers: { Origin: origin }, maxRedirects: 0 });
  await admin.reload();
  await expect(admin.getByRole('listitem').filter({ hasText: marker })).toHaveCount(0);

  // Public, with the author's name, as text, no script run.
  await anon.goto(NODE);
  await expect(section(anon)).toContainText(`<script>window.__xss = 1</script><b>${marker}</b>`);
  await expect(section(anon)).toContainText('Ioana Adnotare');
  expect(await anon.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await expect(section(anon).locator('b')).toHaveCount(0);
});

test('the server refuses a text under 10 characters', async ({ browser }) => {
  const email = uniqueEmail('scurt');
  const anon = await browser.newPage();
  await register(anon, 'Scurt Test', email, 'parola-scurt-1');
  const user = await loggedIn(browser, email, 'parola-scurt-1', NODE);
  const box = section(user).getByLabel('Adaugă o întrebare sau un comentariu');
  // Past the browser's minlength check: the server decides.
  await box.evaluate((el: HTMLTextAreaElement) => el.removeAttribute('minlength'));
  await box.fill('prea  ');
  await section(user).getByRole('button', { name: 'Trimite' }).click();
  await expect(section(user).getByRole('alert')).toHaveText(/cel puțin 10 caractere/);
});

test('the admin rejects from the queue: it leaves the queue and is never public', async ({ browser }) => {
  const email = uniqueEmail('respins');
  const anon = await browser.newPage();
  await register(anon, 'Respins Test', email, 'parola-respins-1');
  const marker = `r${Date.now()}`;
  const user = await loggedIn(browser, email, 'parola-respins-1', NODE);
  await section(user).getByLabel('Adaugă o întrebare sau un comentariu').fill(`${marker} o întrebare care va fi respinsă`);
  await section(user).getByRole('button', { name: 'Trimite' }).click();
  await expect(section(user).getByRole('status')).toHaveText(/trimisă spre moderare/);

  const admin = await loggedIn(browser, E2E_ADMIN.email, E2E_ADMIN.password, '/admin');
  await admin.getByRole('listitem').filter({ hasText: marker }).getByRole('button', { name: 'Respinge' }).click();
  await expect(admin.getByRole('listitem').filter({ hasText: marker })).toHaveCount(0);
  await anon.goto(NODE);
  await expect(section(anon)).not.toContainText(marker);
});
