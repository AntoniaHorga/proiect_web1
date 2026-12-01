// DS-005 /audit (D-016, D-026) on the 3 real years published by the global setup: the real
// reconciliation reports, the year URL, the original files streamed through FileStorageService,
// and no download for a batch that is not published. Other specs may publish fiscal year 2099
// (admin-upload.spec.ts), so nothing here counts the years.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { importBatches } from '../../src/db/schema';
import { EXPENSE_LAYOUT } from '../../src/lib/budget/layout';
import { connectE2eDb } from './fixtures';

const sha = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

test('/audit shows the real reconciliation reports, the year sentences and only the files', async ({ page }) => {
  await page.goto('/audit');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Metodologie, audit și reconciliere');
  await expect(page.getByRole('heading', { name: 'Rapoarte de reconciliere' })).toBeVisible();
  for (const year of [2022, 2024, 2025]) {
    const card = page.locator(`#an-${year}`);
    await expect(card.getByRole('heading', { name: `Execuție ${year}` })).toBeVisible();
    await expect(card.getByText('Potrivire exactă', { exact: true })).toBeVisible();
  }
  const y2025 = page.locator('#an-2025');
  await expect(y2025.getByRole('row', { name: /Credite definitive/ })).toContainText('48.258.490,00');
  await expect(y2025.getByRole('row', { name: /Încasări realizate/ })).toContainText('20.782.961,00');
  await expect(y2025.getByText('1.665 de verificări (capitole, subcapitole, titluri), toate cu diferența 0,00 lei')).toBeVisible();
  await expect(y2025.getByText('Justificare: nu a fost necesară (potrivire exactă)')).toBeVisible();

  await expect(page.getByText('Schiță orientativă, nu la scară')).toBeVisible();
  await expect(page.getByRole('link', { name: /DATA\.md/ })).toHaveAttribute('href', 'https://github.com/AntoniaHorga/proiect_web1/blob/main/DATA.md');
  await expect(page.getByText('În 2025, FEADR era raportat sub 48.02.04 și 45.02.53, numărat la „Fonduri Europene”.')).toBeVisible();
  await expect(page.getByText('În 2024, PNRR era raportat sub 42.02.88 și 42.02.89, numărat la „Fonduri Europene”.')).toBeVisible();
  await expect(page.getByText('În 2022 nu apar linii PNRR sau FEADR în fișierul de venituri.')).toBeVisible();
  await expect(page.getByText(/^Capitolul 37\.02 al veniturilor/)).toBeVisible();

  await expect(page.getByRole('link', { name: 'cheltuieli2025.xlsx' })).toHaveAttribute('href', '/audit/2025/cheltuieli');
  await expect(page.getByRole('link', { name: 'CSV din explorator (2025)' })).toHaveAttribute('href', '/api/explorator/csv?an=2025');
  await expect(page.getByText(/JSON|Open Data|stornări/)).toHaveCount(0);
});

test('/audit?an=2024 focuses 2024; ?an=2023 says it is not published and lists the published years', async ({ page }) => {
  await page.goto('/audit?an=2024');
  await expect(page.getByRole('navigation', { name: 'Anii publicați' }).getByRole('link', { name: '2024', exact: true })).toHaveAttribute('aria-current', 'page');
  const card = page.locator('#an-2024');
  await expect(card.getByRole('heading', { name: 'Diferențe pe capitole' })).toBeVisible();
  await expect(card.getByText(/^Nicio diferență în 2024/)).toBeVisible();
  // The other years stay visible, as links to their own report.
  await expect(page.locator('#an-2022').getByRole('link', { name: 'Vezi raportul pe capitole pentru 2022 →' })).toHaveAttribute('href', '/audit?an=2022');
  await expect(page.locator('#an-2022').getByRole('heading', { name: 'Diferențe pe capitole' })).toHaveCount(0);

  await page.goto('/audit?an=2023');
  const notice = page.getByRole('status');
  await expect(notice.getByRole('heading', { name: 'Anul 2023 nu este publicat' })).toBeVisible();
  for (const year of ['2022', '2024', '2025']) await expect(notice.getByRole('link', { name: year, exact: true })).toHaveAttribute('href', `/audit?an=${year}`);
  // A malformed year renders the Romanian not-found page with a real 404 status: the year is
  // checked before the page's Suspense starts streaming (PATTERN-016, review #4, #27).
  await page.goto('/audit?an=abc');
  await expect(page.getByRole('heading', { name: 'Pagina nu există' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Rapoarte de reconciliere' })).toHaveCount(0);
});

test('downloads the original cheltuieli2025.xlsx, byte for byte', async ({ page }) => {
  await page.goto('/audit');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'cheltuieli2025.xlsx' }).click()]);
  expect(download.suggestedFilename()).toBe('cheltuieli2025.xlsx');
  const response = await page.request.get('/audit/2025/cheltuieli');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  expect(response.headers()['content-disposition']).toContain('attachment');
  expect(sha(await response.body())).toBe(sha(readFileSync('data/raw/cheltuieli2025.xlsx')));
});

test('the file of an unpublished import cannot be downloaded', async ({ request }) => {
  const { db, pool } = connectE2eDb();
  // A reconciled, never published batch whose original is stored (the fixture stored this file).
  const data = readFileSync('data/raw/cheltuieli2022.xlsx');
  const [row] = await db
    .insert(importBatches)
    .values({
      kind: 'expense',
      fiscalYear: 2097,
      sourceFilename: 'cheltuieli2097.xlsx',
      sourceSha256: sha(data),
      parserVersion: 0,
      columnLayout: EXPENSE_LAYOUT,
      status: 'reconciled',
      reconciliationStatus: 'exact_match',
      reconciledAt: new Date(),
    })
    .returning({ id: importBatches.id });
  try {
    expect((await request.get('/audit/2097/cheltuieli')).status()).toBe(404);
    expect((await request.get('/audit/2022/cheltuieli')).status()).toBe(200);
    for (const path of ['/audit/2023/cheltuieli', '/audit/2025/json', '/audit/abcd/venituri']) expect((await request.get(path)).status()).toBe(404);
  } finally {
    await db.delete(importBatches).where(eq(importBatches.id, row!.id));
    await pool.end();
  }
});

test.describe('sticky year bar and back button (plan "sticky year bar and back button on /audit")', () => {
  /** The reports heading sits just under the sticky bar, and the URL has no hash. */
  async function expectAtReports(page: import('@playwright/test').Page) {
    const bar = page.getByTestId('bara-comutatoare');
    const heading = page.getByRole('heading', { name: 'Rapoarte de reconciliere' });
    await expect
      .poll(async () => {
        const b = (await bar.boundingBox())!;
        const h = (await heading.boundingBox())!;
        return h.y - (b.y + b.height);
      })
      .toBeGreaterThanOrEqual(0);
    const b = (await bar.boundingBox())!;
    const h = (await heading.boundingBox())!;
    expect(h.y - (b.y + b.height)).toBeLessThanOrEqual(40);
    expect(b.y).toBeLessThanOrEqual(1);
    expect(page.url()).not.toContain('#');
  }

  test('the bar stays visible after scrolling; a year, „Toți anii” and the back button land at the reports', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await page.goto('/audit');
    const nav = page.getByRole('navigation', { name: 'Anii publicați' });
    await expect(nav.getByRole('link', { name: 'Toți anii' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: 'Înapoi la toți anii' })).toHaveCount(0);

    // From far below the reports (the downloads), the bar is still in view.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1500);
    await expect(nav).toBeInViewport();
    await nav.getByRole('link', { name: '2024', exact: true }).click();
    await expect(page).toHaveURL(/\/audit\?an=2024$/);
    await expect(nav.getByRole('link', { name: '2024', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'Toți anii' })).not.toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#an-2024').getByRole('heading', { name: 'Diferențe pe capitole' })).toBeVisible();
    await expectAtReports(page);

    // „Toți anii” returns to /audit with the three years.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await nav.getByRole('link', { name: 'Toți anii' }).click();
    await expect(page).toHaveURL(/\/audit$/);
    await expect(nav.getByRole('link', { name: 'Toți anii' })).toHaveAttribute('aria-current', 'page');
    for (const year of ['2022', '2024', '2025']) await expect(page.locator(`#an-${year}`)).toBeVisible();
    await expect(page.locator('#an-2024').getByRole('heading', { name: 'Diferențe pe capitole' })).toHaveCount(0);
    await expectAtReports(page);

    // The back button returns to /audit with the three years.
    await nav.getByRole('link', { name: '2025', exact: true }).click();
    await expect(page).toHaveURL(/\/audit\?an=2025$/);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.getByRole('link', { name: 'Înapoi la toți anii' }).click();
    await expect(page).toHaveURL(/\/audit$/);
    for (const year of ['2022', '2024', '2025']) await expect(page.locator(`#an-${year}`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Înapoi la toți anii' })).toHaveCount(0);
    await expectAtReports(page);
  });

  test('an unpublished year also has the back button, and no chip is current', async ({ page }) => {
    await page.goto('/audit?an=2023');
    const nav = page.getByRole('navigation', { name: 'Anii publicați' });
    await expect(nav.locator('[aria-current]')).toHaveCount(0);
    await page.getByRole('link', { name: 'Înapoi la toți anii' }).click();
    await expect(page).toHaveURL(/\/audit$/);
    for (const year of ['2022', '2024', '2025']) await expect(page.locator(`#an-${year}`)).toBeVisible();
  });

  test('360 px: the bar is one compact row, no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    for (const path of ['/audit', '/audit?an=2024']) {
      await page.goto(path);
      const bar = page.getByTestId('bara-comutatoare');
      await expect(bar).toBeVisible();
      expect((await bar.boundingBox())!.height, path).toBeLessThanOrEqual(64);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    }
  });
});

test('the original route accepts only cheltuieli and venituri, never inherited keys (review #19)', async ({ request }) => {
  for (const tip of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    expect((await request.get(`/audit/2025/${tip}`)).status(), tip).toBe(404);
  }
});
