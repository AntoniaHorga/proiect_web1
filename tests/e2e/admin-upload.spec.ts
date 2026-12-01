// DS-007, D-024: upload → limits → original stored → preview → mapping → import → report →
// publish (D-004). The batch is fiscal year 2099 and the layouts start with "E2E " (PATTERN-007:
// the global teardown deletes exactly those rows).
import { expect, test, type Browser } from '@playwright/test';
import { REVENUE_ROWS, REVENUE_WIDTH, csv } from '../unit/helpers';
import { E2E_ADMIN } from './fixtures';

async function adminPage(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/login?next=%2Fadmin');
  await page.getByLabel('Adresă de Email').fill(E2E_ADMIN.email);
  await page.getByLabel('Parolă', { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return page;
}

test('a refused file shows a Romanian message and no step 2', async ({ browser }) => {
  const page = await adminPage(browser);
  await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles({ name: 'fals.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('<html><table></table></html>') });
  await page.getByLabel('An bugetar').fill('2099');
  await page.getByRole('button', { name: 'Încarcă și verifică' }).click();
  await expect(page.getByRole('region', { name: 'Import fișier' }).getByRole('alert')).toHaveText('Fișierul nu este un registru XLSX valid.');
  await expect(page.getByRole('heading', { name: 'Pasul 2 · Maparea coloanelor' })).toHaveCount(0);
});

test('upload, preview, map, import, reconciliation report, publish', async ({ browser }) => {
  const page = await adminPage(browser);
  // A unique file per run, so the sha256 is new (an identical file would be "already imported").
  const rows = [{ ...REVENUE_ROWS[0]!, name: `TOTAL VENITURI ${Date.now()}` }, ...REVENUE_ROWS.slice(1)];
  await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles({ name: 'venituri-e2e.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(rows, REVENUE_WIDTH)) });
  await page.getByLabel('Tip').selectOption('revenue');
  await page.getByLabel('An bugetar').fill('2099');
  await page.getByRole('button', { name: 'Încarcă și verifică' }).click();

  const step2 = page.getByRole('form', { name: 'Pasul 2 · Maparea coloanelor' });
  await expect(step2).toContainText('venituri-e2e.csv');
  await expect(step2).toContainText(`${rows.length + 2} rânduri × ${REVENUE_WIDTH} coloane`);
  await expect(step2.getByRole('columnheader', { name: 'O' })).toBeVisible();
  // Pre-filled from the default revenue layout; the expense-only fields are absent.
  await expect(step2.getByLabel('Încasări realizate')).toHaveValue('12');
  await expect(step2.getByLabel('Titlu')).toHaveCount(0);

  // Two fields on one column: refused in Romanian.
  await step2.getByLabel('Încasări realizate').selectOption('7');
  await step2.getByRole('button', { name: 'Importă și reconciliază' }).click();
  await expect(step2.getByRole('alert')).toHaveText('Fiecare câmp are nevoie de o coloană diferită.');

  const layoutName = `E2E venituri ${Date.now()}`;
  await step2.getByLabel('Încasări realizate').selectOption('12');
  await step2.getByLabel('Salvează layout-ul ca (opțional)').fill(layoutName);
  await step2.getByRole('button', { name: 'Importă și reconciliază' }).click();
  await expect(step2.getByRole('status')).toHaveText(/importat și reconciliat/);

  const batch = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Venituri 2099' }) }).first();
  await expect(batch).toContainText('venituri-e2e.csv');
  await expect(batch).toContainText('Potrivire exactă');
  await batch.getByRole('button', { name: 'Publică Venituri 2099' }).click();
  await expect(batch).toContainText('Publicat');

  // The saved layout is offered on the next upload of the same kind.
  await page.reload();
  await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles({ name: 'venituri-e2e-2.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(REVENUE_ROWS, REVENUE_WIDTH)) });
  await page.getByLabel('Tip').selectOption('revenue');
  await page.getByLabel('An bugetar').fill('2099');
  await page.getByRole('button', { name: 'Încarcă și verifică' }).click();
  await expect(page.getByLabel('Pornește de la un layout salvat').getByRole('option', { name: layoutName })).toHaveCount(1);
});

test('a file already imported is reported as information, not as an error (user, 2026-12-01)', async ({ browser }) => {
  const page = await adminPage(browser);
  const rows = [{ ...REVENUE_ROWS[0]!, name: `TOTAL VENITURI ${Date.now()}` }, ...REVENUE_ROWS.slice(1)];
  const file = { name: 'venituri-e2e-dublu.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(rows, REVENUE_WIDTH)) };
  const step2 = page.getByRole('form', { name: 'Pasul 2 · Maparea coloanelor' });
  for (const attempt of [1, 2]) {
    if (attempt === 2) await page.goto('/admin');
    await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles(file);
    await page.getByLabel('Tip').selectOption('revenue');
    await page.getByLabel('An bugetar').fill('2099');
    await page.getByRole('button', { name: 'Încarcă și verifică' }).click();
    await step2.getByRole('button', { name: 'Importă și reconciliază' }).click();
    await expect(step2.getByRole('status')).toHaveText(attempt === 1 ? /importat și reconciliat/ : /deja importat/);
  }
  await expect(step2.getByRole('alert')).toHaveCount(0);
});

test('360 px: /admin has no horizontal page scroll, with the preview open', async ({ browser }) => {
  const page = await adminPage(browser);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByLabel(/Fișier XLSX sau CSV/).setInputFiles({ name: 'venituri-e2e-360.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(REVENUE_ROWS, REVENUE_WIDTH)) });
  await page.getByLabel('Tip').selectOption('revenue');
  await page.getByLabel('An bugetar').fill('2099');
  await page.getByRole('button', { name: 'Încarcă și verifică' }).click();
  await expect(page.getByRole('form', { name: 'Pasul 2 · Maparea coloanelor' })).toBeVisible();
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBe(width);
  }
});

test('/admin has one page heading (SEO review of PR #14, user 2026-12-01)', async ({ browser }) => {
  const page = await adminPage(browser);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Administrare');
  await expect(page.getByRole('heading', { level: 2, name: 'Import fișier' })).toBeVisible();
});
