// npm run screenshots: DS screens in light and dark, mobile and desktop (DESIGN.md step 5).
// Skipped in a normal `npm run test:e2e`.
import { expect, test, type Browser } from '@playwright/test';
import { eq, inArray } from 'drizzle-orm';
import { annotations, localityStats, users } from '../../src/db/schema';
import { REVENUE_ROWS, REVENUE_WIDTH, csv } from '../unit/helpers';
import { CENSUS_2021 } from '../../src/lib/budget/population';
import { connectE2eDb, E2E_ADMIN } from './fixtures';

test.skip(!process.env.SCREENSHOTS, 'run with npm run screenshots');

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 360, height: 780 } } as const;
const THEMES = ['light', 'dark'] as const;
/** D-022: the theme comes from the "tema" cookie, not from the system setting. */
async function themedContext(browser: Browser, viewport: { width: number; height: number }, theme: (typeof THEMES)[number]) {
  const context = await browser.newContext({ viewport });
  await context.addCookies([{ name: 'tema', value: theme, url: test.info().project.use.baseURL! }]);
  return context;
}
/** The DS-004 ECharts charts animate for 400 ms after the first paint; wait until both are drawn. */
async function settleCharts(page: import('@playwright/test').Page, path: string) {
  if (!path.startsWith('/comparatii')) return;
  await expect(page.locator('canvas')).toHaveCount(2);
  await page.waitForTimeout(800);
}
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
  // D-025: one pending annotation (long text) for the moderation queue and one approved on
  // 2025 · educatie_cultura › 65.02 for DS-002; they go with the user (on delete cascade).
  const { db, pool } = connectE2eDb();
  const [maria] = await db.select({ id: users.id }).from(users).where(eq(users.name, 'Maria-Alexandra Popescu-Constantinescu')).limit(1);
  const node = { userId: maria!.id, fiscalYear: 2025, view: 'functional', domeniu: 'educatie_cultura', cod: '65.02' };
  await db.insert(annotations).values([
    { ...node, body: 'De ce rata de execuție la învățământ este mai mică decât anul trecut? '.repeat(4).trim(), status: 'pending' },
    { ...node, body: 'Din ce fonduri a fost achiziționat microbuzul școlar? Este inclus în acest capitol?', status: 'approved' },
  ]);
  await pool.end();

  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await themedContext(browser, viewport, theme);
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
      // D-024 step 2 (mock confirmed 2026-11-30): the preview and the mapping of a revenue CSV.
      await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles({ name: 'venituri-exemplu.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(REVENUE_ROWS, REVENUE_WIDTH)) });
      await page.getByLabel('Tip').selectOption('revenue');
      await page.getByLabel('An bugetar').fill('2099');
      await page.getByRole('button', { name: 'Încarcă și verifică' }).click();
      await expect(page.getByRole('form', { name: 'Pasul 2 · Maparea coloanelor' })).toBeVisible();
      await page.screenshot({ path: shot('DS-007.pasul-2', theme, size), fullPage: true });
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
      const context = await themedContext(browser, viewport, theme);
      const page = await context.newPage();
      for (const [name, path] of views) {
        await page.goto(path);
        // The loading skeleton (aria-busy) streams first; wait for the content.
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await settleCharts(page, path);
        await page.screenshot({ path: shot(name, theme, size), fullPage: true });
      }
      await context.close();
    }
  }
});

test('DS-001 and DS-004 per capita (D-020)', async ({ browser }) => {
  const { db, pool } = connectE2eDb();
  let inserted: number[] = [];
  try {
    inserted = (
      await db
        .insert(localityStats)
        .values(CENSUS_2021.years.map((year) => ({ year, population: CENSUS_2021.population, populationSource: CENSUS_2021.source })))
        .onConflictDoNothing()
        .returning({ year: localityStats.year })
    ).map((r) => r.year);
    for (const [size, viewport] of Object.entries(SIZES)) {
      for (const theme of THEMES) {
        const context = await themedContext(browser, viewport, theme);
        const page = await context.newPage();
        for (const [name, path] of [['DS-001.per-locuitor', '/'], ['DS-004.per-locuitor', '/comparatii?unitate=per-locuitor']] as const) {
          await page.goto(path);
          await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
          await settleCharts(page, path);
          await page.screenshot({ path: shot(name, theme, size), fullPage: true });
        }
        await context.close();
      }
    }
  } finally {
    // Only the rows this test created.
    if (inserted.length > 0) await db.delete(localityStats).where(inArray(localityStats.year, inserted));
    await pool.end();
  }
});

test('DS-002 and DS-003', async ({ browser }) => {
  const views = [
    ['DS-002', '/explorator'],
    ['DS-002.iluminat', '/explorator?an=2025&domeniu=iluminat_dezvoltare&cod=70.02'],
    ['DS-002.economic', '/explorator?an=2025&view=economic&cod=51.02'],
    ['DS-002.adnotari', '/explorator?an=2025&domeniu=educatie_cultura&sel=65.02'],
    ['DS-003', '/cautare?q=iluminat'],
  ] as const;
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await themedContext(browser, viewport, theme);
      const page = await context.newPage();
      for (const [name, path] of views) {
        await page.goto(path);
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // The treemap is drawn after hydration; its animation takes 400 ms (DESIGN.md duration-slow).
        if (size === 'desktop' && name.startsWith('DS-002')) {
          await expect(page.locator('canvas')).toBeVisible();
          await page.waitForTimeout(800);
        }
        await page.screenshot({ path: shot(name, theme, size), fullPage: true });
      }
      await context.close();
    }
  }
});

test('DS-005', async ({ browser }) => {
  const views = [
    ['DS-005', '/audit'],
    ['DS-005.an-2024', '/audit?an=2024'],
    ['DS-005.an-2023', '/audit?an=2023'],
  ] as const;
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await themedContext(browser, viewport, theme);
      const page = await context.newPage();
      for (const [name, path] of views) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
        await page.screenshot({ path: shot(name, theme, size), fullPage: true });
      }
      await context.close();
    }
  }
});

test('DS-008 (the 404 page, D-029)', async ({ browser }) => {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const theme of THEMES) {
      const context = await themedContext(browser, viewport, theme);
      const page = await context.newPage();
      await page.goto('/nuexista');
      await page.screenshot({ path: shot('DS-008', theme, size), fullPage: true });
      await context.close();
    }
  }
});
