// Basic security headers on every response (next.config.ts). No CSP yet.
import { expect, test } from '@playwright/test';
import { E2E_ADMIN } from './fixtures';

for (const path of ['/', '/login', '/admin']) {
  test(`security headers on ${path}`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    const headers = response.headers();
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-content-type-options']).toBe('nosniff');
  });
}

test('login does not redirect to another site through a tab in next', async ({ page }) => {
  await page.goto('/login?next=%2F%09%2Fevil.example');
  expect(await page.locator('input[name=next]').inputValue()).toBe('/');
});

// The header marks the current section (darker blue and the gold underline, DS-005 mock) with
// aria-current="page", exactly one link per page.
const SECTIONS: [string, string][] = [
  ['/', 'Tablou de bord'],
  ['/explorator', 'Explorator'],
  ['/cautare', 'Căutare'],
  ['/comparatii', 'Comparații an/an'],
  ['/audit?an=2024', 'Metodologie'],
];
for (const [path, name] of SECTIONS) {
  test(`${path} marks its own header link`, async ({ page }) => {
    await page.goto(path);
    const current = page.getByRole('banner').locator('[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(name);
    await expect(current).toHaveCSS('background-color', 'rgb(12, 46, 122)');
  });
}

test('/admin marks „Administrare” for the admin', async ({ page }) => {
  await page.goto('/login?next=%2Fadmin');
  await page.getByLabel('Adresă de Email').fill(E2E_ADMIN.email);
  await page.getByLabel('Parolă', { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  const current = page.getByRole('banner').locator('[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText('Administrare');
});

test('/login marks no section', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('banner').locator('[aria-current="page"]')).toHaveCount(0);
});
