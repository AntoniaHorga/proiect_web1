// Data API (C-001..C-003) and the screens DS-001 / and DS-004 /comparatii on the 3 real
// years, imported and published by the global setup. Every view is reproduced from its URL.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { inArray } from 'drizzle-orm';
import { localityStats } from '../../src/db/schema';
import { CENSUS_2021 } from '../../src/lib/budget/population';
import { connectE2eDb } from './fixtures';

test.describe('data API', () => {
  test('GET /api/sinteza answers JSON with amounts as strings of bani', async ({ request }) => {
    const res = await request.get('/api/sinteza');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expect(body.an).toBe(2025);
    expect(body.aniPublicati).toEqual([2022, 2024, 2025]);
    expect(body.kpi.sold).toMatch(/^-?\d+$/);
    expect(body.perLocuitor).toBeNull();
    expect((await (await request.get('/api/sinteza?an=2024')).json()).an).toBe(2024);
  });

  test('a bad parameter gives 400 and an unpublished year 404', async ({ request }) => {
    const bad = await request.get('/api/sinteza?an=abc');
    expect(bad.status()).toBe(400);
    expect(await bad.json()).toEqual({ error: 'parametru_invalid', parametru: 'an' });
    const missing = await request.get('/api/semnale?an=2023');
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toEqual({ error: 'an_nepublicat' });
    expect((await request.get('/api/comparatii?axa=titlu')).status()).toBe(400);
  });

  test('GET /api/semnale compares 2024 with 2022', async ({ request }) => {
    const body = await (await request.get('/api/semnale?an=2024')).json();
    expect(body.fataDeAn).toBe(2022);
    expect(body.variatii.length).toBeGreaterThan(0);
  });

  test('GET /api/comparatii shows the FEADR note on Fonduri Europene in 2025; per capita needs the population', async ({ request }) => {
    const body = await (await request.get('/api/comparatii?axa=sursa')).json();
    const eu = body.randuri.find((r: { cheie: string }) => r.cheie === 'fonduri_europene');
    const y2025 = eu.ani.find((v: { an: number }) => v.an === 2025);
    expect(y2025.note.some((n: string) => n.includes('45.02.53'))).toBe(true);
    const perCapita = await request.get('/api/comparatii?unitate=per-locuitor');
    expect(perCapita.status()).toBe(400);
    expect(await perCapita.json()).toEqual({ error: 'populatie_lipsa' });
  });
});

test.describe('DS-001 and DS-004', () => {
  test('/?an=2024 reproduces the 2024 dashboard', async ({ page }) => {
    await page.goto('/?an=2024');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('investițiile');
    await expect(page.getByRole('link', { name: '2024' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('Sold (încasări − plăți)')).toBeVisible();
    await expect(page.getByText('față de 2022').first()).toBeVisible();
    // No population in locality_stats: no per capita KPI.
    await expect(page.getByText('/ locuitor')).toHaveCount(0);
  });

  test('the quick summary puts each term before its value (review of PR #8, finding 8)', async ({ page }) => {
    await page.goto('/');
    const groups = page.locator('aside dl > div');
    await expect(groups).toHaveCount(4);
    const order = await groups.evaluateAll((divs) => divs.map((d) => [...d.children].map((c) => c.tagName).join(',')));
    expect(order).toEqual(['DT,DD', 'DT,DD', 'DT,DD', 'DT,DD']);
  });

  test('an unpublished year shows the empty state', async ({ page }) => {
    await page.goto('/?an=2023');
    await expect(page.getByText('Nu există date bugetare publicate')).toBeVisible();
    await expect(page.getByRole('link', { name: '2025' })).toBeVisible();
  });

  test('/comparatii?axa=sursa shows Fonduri Europene with the moved-chapter note', async ({ page }) => {
    await page.goto('/comparatii?axa=sursa');
    await expect(page.getByRole('link', { name: 'Surse de venit' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('cell', { name: /Fonduri Europene/ })).toBeVisible();
    await expect(page.getByText(/FEADR este raportat și sub 45\.02\.53/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Per locuitor' })).toHaveCount(0);
  });

  for (const path of ['/', '/comparatii', '/comparatii?axa=capitol']) {
    test(`${path} has no horizontal scroll at 360 px`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
      const page = await context.newPage();
      await page.goto(path);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(360);
      await context.close();
    });
  }
});

test.describe('population, balance note, summary and variation colours (D-020)', () => {
  test('/ explains a negative balance and sums up the investments of every year', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Sold negativ: în acest an s-a plătit mai mult decât s-a încasat;')).toBeVisible();
    await expect(page.getByText(/Rata de execuție a investițiilor: 75,0% \(2022\), 23,1% \(2024\), 23,9% \(2025\)\./)).toBeVisible();
    await expect(page.getByText(/au crescut de 7,1 ori în 2025 față de 2022/)).toBeVisible();
    await expect(page.getByText('sub 0,1%').first()).toBeVisible(); // Necategorisit: 8.000 lei of 20,78 mil.
  });

  test('variations use the neutral attention colour, with a legend', async ({ page }) => {
    for (const path of ['/', '/comparatii?axa=capitol']) {
      await page.goto(path);
      await expect(page.getByText('variație peste 30%').first()).toBeVisible();
      expect(await page.locator('main [class*="finance-critical"]').count()).toBe(0);
    }
  });

  test('per capita appears with the Census 2021 label when locality_stats has the population', async ({ page }) => {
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
      expect(inserted).toEqual(CENSUS_2021.years);
      await page.goto('/');
      await expect(page.getByText(/plăți \/ locuitor \(4\.529 loc\., populația rezidentă la Recensământul 2021/)).toBeVisible();
      await page.goto('/comparatii');
      await page.getByRole('link', { name: 'Per locuitor' }).click();
      await expect(page).toHaveURL(/unitate=per-locuitor/);
      await expect(page.getByText(/Per locuitor: 4\.529 locuitori, populația rezidentă la Recensământul 2021/)).toBeVisible();
    } finally {
      // Only the rows this test created.
      if (inserted.length > 0) await db.delete(localityStats).where(inArray(localityStats.year, inserted));
      await pool.end();
    }
  });
});

test.describe('sticky switches and DS-004 charts (plan "Polish after the live check")', () => {
  for (const { path, bar, link, url } of [
    { path: '/?an=2025', bar: 'Anul afișat', link: '2024', url: /\/\?an=2024$/ },
    { path: '/comparatii', bar: 'Axa de comparație', link: 'Capitole', url: /\/comparatii\?axa=capitol$/ },
  ]) {
    test(`${path}: the switches stay at the top while scrolling and a change keeps the scroll`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 700 });
      await page.goto(path);
      const nav = page.getByRole('navigation', { name: bar });
      await expect(nav).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 900));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
      await expect(nav).toBeInViewport();
      await nav.getByRole('link', { name: link }).click();
      await expect(page).toHaveURL(url);
      await expect(nav.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
    });

    test(`${path}: at 360 px the bar is one compact row`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto(path);
      const bar = page.getByTestId('bara-comutatoare');
      await expect(bar).toBeVisible();
      const box = (await bar.boundingBox())!;
      expect(box.height).toBeLessThanOrEqual(64);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }

  test('/comparatii draws the two charts above the tables, with 2023 marked as missing', async ({ page }) => {
    await page.goto('/comparatii');
    const line = page.getByRole('img', { name: /Plăți pe cele 7 domenii/ });
    const bars = page.getByRole('img', { name: /Funcționare și Investiții/ });
    await expect(line).toBeVisible();
    await expect(bars).toBeVisible();
    await expect(line.locator('canvas')).toHaveCount(1);
    await expect(page.getByText('2023 lipsește din arhiva publică', { exact: false }).first()).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
  });
});

test.describe('plan "Polish after the second live check"', () => {
  test('/comparatii table: variations are badges, rows with 0 in every year are dimmed', async ({ page }) => {
    for (const axa of ['domeniu', 'capitol']) {
      await page.goto(`/comparatii?axa=${axa}`);
      const table = page.getByRole('table');
      await expect(table).toBeVisible();
      const badges = table.locator('tbody td:not(:first-child) .rounded-full');
      expect(await badges.count()).toBeGreaterThan(0);
      for (const text of await badges.allTextContents()) expect(text).toMatch(/față de \d{4}/);
      const rows = await table.locator('tbody tr').evaluateAll((trs) =>
        trs.map((tr) => ({
          zero: [...tr.querySelectorAll('td')].slice(1).every((td) => td.textContent!.startsWith('0 lei')),
          dimmed: tr.classList.contains('text-fg-muted'),
        })),
      );
      for (const r of rows) expect(r.dimmed).toBe(r.zero);
    }
  });

  test('the sticky bars have the floating-panel shadow', async ({ page }) => {
    await page.goto('/comparatii');
    await expect(page.getByTestId('bara-comutatoare')).toHaveClass(/shadow-lg/);
    await page.goto('/explorator');
    await expect(page.getByTestId('bara-filtre')).toHaveClass(/shadow-lg/);
  });
});

test.describe('plan "Cycle 8" (D-028)', () => {
  test('/comparatii exports the comparison as CSV, a row per category and year, then the totals (C-008)', async ({ page }) => {
    await page.goto('/comparatii?axa=sectiune');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export CSV' }).click()]);
    expect(download.suggestedFilename()).toBe('buget-sura-mare-comparatii-sectiune.csv');
    const text = readFileSync((await download.path())!, 'utf8');
    const lines = text.split('\r\n');
    expect(lines.slice(0, 2)).toEqual(['\uFEFFsep=;', 'An;Axa;Cod;Categorie;Suma Aprobata;Suma Executata;Procent Executie;Variatie Procent']);
    expect(lines).toContainEqual(expect.stringMatching(/^2022;sectiune;investitii;Investitii;\d+;\d+;\d+;$/));
    expect(lines).toContainEqual(expect.stringMatching(/^2024;sectiune;investitii;Investitii;\d+;\d+;\d+;-?\d+$/));
    expect(lines).toContainEqual(expect.stringMatching(/^2025;sectiune;;Total;48258490;\d+;\d+;-?\d+$/));
  });

  test('the CSV route refuses unitate and a bad axis; on the lei view the button links to the axis', async ({ page, request }) => {
    const res = await request.get('/api/comparatii/csv?axa=domeniu&unitate=per-locuitor');
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: 'parametru_invalid', parametru: 'unitate' });
    expect((await request.get('/api/comparatii/csv?axa=xx')).status()).toBe(400);
    await page.goto('/comparatii');
    await expect(page.getByRole('link', { name: 'Export CSV' })).toHaveAttribute('href', '/api/comparatii/csv');
    await page.goto('/comparatii?axa=capitol');
    await expect(page.getByRole('link', { name: 'Export CSV' })).toHaveAttribute('href', '/api/comparatii/csv?axa=capitol');
  });

  test('on the per-capita view the button says it exports lei', async ({ page }) => {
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
      await page.goto('/comparatii?axa=sursa&unitate=per-locuitor');
      await expect(page.getByRole('link', { name: 'Export CSV (lei)' })).toHaveAttribute('href', '/api/comparatii/csv?axa=sursa');
    } finally {
      if (inserted.length > 0) await db.delete(localityStats).where(inArray(localityStats.year, inserted));
      await pool.end();
    }
  });
});
