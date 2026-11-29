// Routes are checked on the server (D-017): visitor, user and admin.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { E2E_ADMIN, E2E_EMAIL_DOMAIN } from './fixtures';

const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}${E2E_EMAIL_DOMAIN}`;

async function registerViaUi(page: Page, name: string, email: string, password: string) {
  await page.goto('/register');
  await page.getByLabel('Nume complet').fill(name);
  await page.getByLabel('Adresă de Email').fill(email);
  await page.getByLabel('Parolă (minim 8 caractere)').fill(password);
  await page.getByRole('button', { name: 'Creează cont' }).click();
  await expect(page).toHaveURL(/\/login\?registered=1$/);
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.getByLabel('Adresă de Email').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
}

async function loggedInPage(browser: Browser, email: string, password: string, next = '/') {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await loginViaUi(page, email, password);
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, '\\/')}$`));
  return page;
}

/** Can this email and password log in, in a fresh browser context? */
async function canLogIn(browser: Browser, email: string, password: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login');
  await loginViaUi(page, email, password);
  // Wait for the outcome itself: the redirect away from /login, or the login error.
  // networkidle alone could read the URL before a slow login had redirected.
  const ignore = () => undefined;
  await Promise.race([
    page.waitForURL((url) => !url.pathname.startsWith('/login')).catch(ignore),
    page.getByText('Email sau parolă greșită.').waitFor().catch(ignore),
  ]);
  const ok = !page.url().includes('/login');
  await context.close();
  return ok;
}

test('a visitor asking for /admin is sent to /login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
});

test('register, login, cookie flags, 404 on /admin for a user, logout', async ({ page, context }) => {
  const email = uniqueEmail('user');
  await registerViaUi(page, 'Ion Popescu', email, 'parola-ion-1');
  await expect(page.getByText('Cont creat! Te rugăm să te autentifici.')).toBeVisible();

  await loginViaUi(page, email.toUpperCase(), 'parola-ion-1');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Ion Popescu')).toBeVisible();

  const session = (await context.cookies()).find((c) => c.name === 'session');
  expect(session).toBeDefined();
  expect(session!.httpOnly).toBe(true);
  expect(session!.sameSite).toBe('Lax');

  const response = await page.goto('/admin');
  expect(response!.status()).toBe(404);

  await page.goto('/');
  await page.getByRole('button', { name: 'Ieșire' }).click();
  await expect(page.getByRole('link', { name: 'Cont', exact: true })).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === 'session')).toBeUndefined();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
});

test('wrong password shows one error for both wrong password and unknown email', async ({ page }) => {
  await page.goto('/login');
  await loginViaUi(page, E2E_ADMIN.email, 'parola-gresita');
  await expect(page.locator('form').getByRole('alert')).toHaveText('Email sau parolă greșită.');
  await loginViaUi(page, uniqueEmail('nimeni'), 'parola-gresita');
  await expect(page.locator('form').getByRole('alert')).toHaveText('Email sau parolă greșită.');
});

test('the admin sees /admin and resets a password; the user is logged out', async ({ browser }) => {
  const email = uniqueEmail('reset');
  const anon = await browser.newPage();
  await registerViaUi(anon, 'Maria Reset', email, 'parola-veche-1');
  const userPage = await loggedInPage(browser, email, 'parola-veche-1');

  const admin = await loggedInPage(browser, E2E_ADMIN.email, E2E_ADMIN.password, '/admin');
  const response = await admin.goto('/admin');
  expect(response!.status()).toBe(200);
  await expect(admin.getByRole('heading', { name: 'Utilizatori' })).toBeVisible();

  await admin.getByLabel('Parolă nouă pentru Maria Reset').fill('parola-noua-1');
  await admin.getByRole('row', { name: /Maria Reset/ }).getByRole('button', { name: 'Resetează parola' }).click();
  await expect(admin.getByText('Parola a fost resetată. Sesiunile utilizatorului au fost închise.')).toBeVisible();

  await userPage.reload();
  await expect(userPage.getByRole('link', { name: 'Cont', exact: true })).toBeVisible();
  expect(await canLogIn(browser, email, 'parola-veche-1')).toBe(false);
  expect(await canLogIn(browser, email, 'parola-noua-1')).toBe(true);
});

test('the reset Server Action refuses a user session, even with the admin form fields', async ({ browser }) => {
  const target = uniqueEmail('target');
  const attacker = uniqueEmail('attacker');
  const anon = await browser.newPage();
  await registerViaUi(anon, 'Tinta Test', target, 'parola-tinta-1');
  await registerViaUi(anon, 'Atacator Test', attacker, 'parola-atac-1');

  // The fields of the admin's reset form for the target (action id, bound user id),
  // posted as multipart, like React's form (encType multipart/form-data) without JavaScript.
  const admin = await loggedInPage(browser, E2E_ADMIN.email, E2E_ADMIN.password, '/admin');
  await admin.goto('/admin');
  const form = admin.getByRole('row', { name: /Tinta Test/ }).locator('form');
  const fields = await form.evaluate((f: HTMLFormElement) =>
    Object.fromEntries([...new FormData(f).entries()].map(([k, v]) => [k, String(v)])),
  );
  const passwordField = await form.locator('input[type=password]').getAttribute('name');
  expect(passwordField).toBeTruthy();
  const origin = new URL(admin.url()).origin;

  // A user posts them: nothing changes.
  const user = await loggedInPage(browser, attacker, 'parola-atac-1');
  await user.request.post('/admin', {
    multipart: { ...fields, [passwordField!]: 'parola-furata-1' },
    headers: { Origin: origin },
    maxRedirects: 0,
  });
  expect(await canLogIn(browser, target, 'parola-tinta-1')).toBe(true);
  expect(await canLogIn(browser, target, 'parola-furata-1')).toBe(false);

  // Control: the same request from the admin does change it (the request shape is valid).
  await admin.request.post('/admin', {
    multipart: { ...fields, [passwordField!]: 'parola-admin-set-1' },
    headers: { Origin: origin },
    maxRedirects: 0,
  });
  expect(await canLogIn(browser, target, 'parola-admin-set-1')).toBe(true);
});
