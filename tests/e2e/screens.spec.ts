// npm run screenshots: DS screens in light and dark, mobile and desktop (DESIGN.md step 5).
// Skipped in a normal `npm run test:e2e`.
import { expect, test } from '@playwright/test';
import { E2E_ADMIN } from './fixtures';

test.skip(!process.env.SCREENSHOTS, 'run with npm run screenshots');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } } as const;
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
