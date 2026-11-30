// npm run screenshots: DS screens in light and dark, mobile and desktop (DESIGN.md step 5).
// Skipped in a normal `npm run test:e2e`.
import { expect, test } from '@playwright/test';
import { E2E_ADMIN } from './fixtures';

test.skip(!process.env.SCREENSHOTS, 'run with npm run screenshots');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 360, height: 780 } } as const;
const THEMES = ['light', 'dark'] as const;
const shot = (name: string, theme: string, size: string) =>
  `docs/design/screens/${name}.${theme}${size === 'mobile' ? '.mobile' : ''}.png`;

test('DS-006 and DS-007', async ({ browser }) => {
  // A long name and email in the users table (long-text state); removed by the global teardown.
  const setup = await browser.newPage();
  await setup.goto('/register');
  await setup.getByLabel('Nume complet').fill('Maria-Alexandra Popescu-Constantinescu');
  await setup.getByLabel('Adresă de Email').fill(`maria.alexandra.popescu.constantinescu-${Date.now()}@e2e.test`);
  await setup.getByLabel('Parolă (minim 8 caractere)').fill('parola-maria-1');
  await setup.getByRole('button', { name: 'Creează cont' }).click();
  await expect(setup).toHaveURL(/registered=1/);

  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await browser.newContext({ viewport, colorScheme: theme });
      const page = await context.newPage();
      await page.goto('/login');
      await page.screenshot({ path: shot('DS-006', theme, size), fullPage: true });
      await page.goto('/register');
      await page.getByLabel('Parolă (minim 8 caractere)').fill('scurta1');
      await page.screenshot({ path: shot('DS-006.register', theme, size), fullPage: true });

      await page.goto('/login?next=%2Fadmin');
      await page.getByLabel('Adresă de Email').fill(E2E_ADMIN.email);
      await page.getByLabel('Parolă', { exact: true }).fill(E2E_ADMIN.password);
      await page.getByRole('button', { name: 'Intră în cont' }).click();
      await expect(page).toHaveURL(/\/admin$/);
      await page.screenshot({ path: shot('DS-007', theme, size), fullPage: true });
      await context.close();
    }
  }
});

test('DS-001 and DS-004', async ({ browser }) => {
  const views = [
    ['DS-001', '/'],
    ['DS-001.empty', '/?an=2023'],
    ['DS-004', '/comparatii?axa=sursa'],
    ['DS-004.capitol', '/comparatii?axa=capitol'],
  ] as const;
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await browser.newContext({ viewport, colorScheme: theme });
      const page = await context.newPage();
      for (const [name, path] of views) {
        await page.goto(path);
        // The loading skeleton (aria-busy) streams first; wait for the content.
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.screenshot({ path: shot(name, theme, size), fullPage: true });
      }
      await context.close();
    }
  }
});
