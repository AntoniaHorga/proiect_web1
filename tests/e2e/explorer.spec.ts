// DS-002 /explorator, DS-003 /cautare and their data API (C-004..C-006) on the 3 real years,
// imported and published by the global setup. Every view is reproduced from its URL (PATTERN-004).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('data API', () => {
  test('GET /api/explorator lists the 7 domains of 2025 with amounts as strings of bani', async ({ request }) => {
    const res = await request.get('/api/explorator');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.an).toBe(2025);
    expect(body.nivel).toBe('domeniu');
    expect(body.copii.map((c: { cheie: string }) => c.cheie)).toContain('educatie_cultura');
    expect(body.total.realizat).toBe('2194027900');
    const iluminat = body.copii.find((c: { cheie: string }) => c.cheie === 'iluminat_dezvoltare');
    expect(iluminat.detalii).toEqual({ domeniu: 'iluminat_dezvoltare', cod: '70.02', titlu: null }); // single chapter skipped
    expect(iluminat.note).toEqual([expect.stringContaining('70.02.05')]);
  });

  test('GET /api/explorator: 400 for a parameter that does not belong to the view, 404 for a missing level or year', async ({ request }) => {
    const bad = await request.get('/api/explorator?titlu=20');
    expect(bad.status()).toBe(400);
    expect(await bad.json()).toEqual({ error: 'parametru_invalid', parametru: 'titlu' });
    const missing = await request.get('/api/explorator?domeniu=educatie_cultura&cod=99.02');
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toEqual({ error: 'nivel_inexistent' });
    expect((await request.get('/api/explorator?an=2023')).status()).toBe(404);
  });

  test('GET /api/explorator/csv gives the detail lines under the node (Q-004, D-021)', async ({ request }) => {
    const res = await request.get('/api/explorator/csv?an=2025&domeniu=educatie_cultura&cod=65.02');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers()['content-disposition']).toBe('attachment; filename="buget-sura-mare-2025-functional-65.02.csv"');
    const text = (await res.body()).toString('utf8');
    expect(text.startsWith('﻿sep=;\r\nAn;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie\r\n')).toBe(true);
    expect(text).toContain('\r\n2025;65.02.04.01;Invatamant secundar inferior;;4110270;3373085;82\r\n');
    expect((await request.get('/api/explorator/csv?view=economic&domeniu=apa_canalizare_mediu')).status()).toBe(400);
  });

  test('GET /api/cautare answers per published year; a short query is refused', async ({ request }) => {
    const body = await (await request.get('/api/cautare?q=învățământ')).json();
    expect(body.ani.map((a: { an: number }) => a.an)).toEqual([2025, 2024, 2022]);
    const y2025 = body.ani[0];
    expect(y2025.total).toBeGreaterThan(0);
    expect(y2025.rezultate.some((r: { cod: string }) => r.cod === '65.02.04')).toBe(true);
    const short = await request.get('/api/cautare?q=ab');
    expect(short.status()).toBe(400);
    expect(await short.json()).toEqual({ error: 'parametru_invalid', parametru: 'q' });
  });
});

test.describe('DS-002 /explorator', () => {
  test('drills down through the table and the panel; every level is its own URL', async ({ page }) => {
    await page.goto('/explorator');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Explorator 2025');
    await page.getByRole('table').getByRole('link', { name: 'Educație și Cultură' }).click();
    await expect(page).toHaveURL(/domeniu=educatie_cultura/);
    await expect(page.getByRole('navigation', { name: 'Nivel curent' })).toContainText('Educație și Cultură');
    await page.getByRole('table').getByRole('link', { name: 'INVATAMANT' }).click();
    await expect(page).toHaveURL(/cod=65\.02(&|$)/);
    await page.reload();
    await expect(page.getByRole('table')).toContainText('Invatamant secundar');
    await expect(page.getByRole('table')).toContainText('65.02.04');
  });

  test('the economic view filters Funcționare / Investiții and shows the Q-006 note', async ({ page }) => {
    await page.goto('/explorator?an=2025&view=economic&cod=65.02&sectiune=investitii');
    await expect(page.getByText('nu poate fi separată de restul capitolului 70.02')).toBeVisible();
    const table = page.getByRole('table');
    await expect(table).toContainText(/active nefinanciare/i);
    await expect(table).not.toContainText(/cheltuieli de personal/i);
  });

  test('changing the year keeps the view and the scroll position; the CSV link carries the selection', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await page.goto('/explorator?an=2025&view=economic&cod=65.02');
    await expect(page.getByRole('link', { name: 'Export CSV' })).toHaveAttribute('href', '/api/explorator/csv?an=2025&view=economic&cod=65.02');
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await page.getByRole('navigation', { name: 'Filtre' }).getByRole('link', { name: '2024' }).click();
    await expect(page).toHaveURL(/an=2024&view=economic&cod=65\.02/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Explorator 2024');
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
  });

  test('a level missing in the year shows the root with a notice', async ({ page }) => {
    await page.goto('/explorator?an=2025&domeniu=educatie_cultura&cod=99.02');
    await expect(page.getByText('Nivelul cerut nu există în 2025')).toBeVisible();
    await expect(page.getByRole('table')).toContainText('Educație și Cultură');
  });

  test('360 px: a compact sticky bar, tiles as buttons that select, no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/explorator?an=2025&domeniu=educatie_cultura&cod=65.02');
    await expect(page.getByText('Vedere', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Servicii auxiliare pentru educatie/ }).click();
    await expect(page).toHaveURL(/sel=65\.02\.11/);
    await expect(page.getByRole('heading', { level: 2, name: 'Servicii auxiliare pentru educatie' })).toBeVisible();
    for (const path of ['/explorator', '/explorator?an=2025&view=economic&cod=65.02', '/cautare?q=iluminat']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    }
  });
});

test('review of PR #11, finding 7: a selection is announced briefly; the panel header has a name', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/explorator?an=2025&domeniu=educatie_cultura&cod=65.02');
  await expect(page.getByRole('complementary', { name: 'Detalii' })).not.toHaveAttribute('aria-live', /.+/);
  await page.getByRole('button', { name: /Servicii auxiliare pentru educatie/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Selectat: Servicii auxiliare pentru educatie' })).toBeAttached();
  await expect(page.getByRole('group', { name: /Servicii auxiliare pentru educatie/ })).toBeVisible();
});

test.describe('DS-003 /cautare', () => {
  test('finds a line in every published year and links expenses to the explorer', async ({ page }) => {
    await page.goto('/cautare?q=iluminat');
    await expect(page.getByRole('searchbox')).toHaveValue('iluminat');
    for (const year of ['2025', '2024', '2022']) await expect(page.getByRole('heading', { level: 2, name: new RegExp(year) })).toBeVisible();
    const link = page.getByRole('link', { name: /Vezi în Explorator/ }).first();
    await expect(link).toHaveAttribute('href', /\/explorator\?an=\d{4}&domeniu=iluminat_dezvoltare&cod=70\.02&sel=70\.02\.06/);
  });

  test('without a query it asks for one; a short query explains the minimum', async ({ page }) => {
    await page.goto('/cautare');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Unde s-au dus banii');
    await page.goto('/cautare?q=ab');
    await expect(page.getByText('cel puțin 3 caractere')).toBeVisible();
  });
});

test.describe('plan "Cycle 8" (D-028, D-029)', () => {
  test('/cautare exports every result as CSV (C-007)', async ({ page }) => {
    await page.goto('/cautare?q=iluminat');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Exportă rezultatele CSV' }).click()]);
    expect(download.suggestedFilename()).toBe('buget-sura-mare-cautare-iluminat.csv');
    const text = readFileSync((await download.path())!, 'utf8');
    expect(text.startsWith('\uFEFFsep=;\r\nAn;Cod Capitol;Denumire;Titlu Economic;Suma Aprobata;Suma Executata;Procent Executie;Tip\r\n')).toBe(true);
    expect(text).toMatch(/\r\n2025;70\.02\.06;[^;\r\n]+;;-?\d+;-?\d+;\d*;Cheltuieli\r\n/);
    expect(text).toMatch(/\r\n2022;70\.02\.06;/);
  });

  test('GET /api/cautare/csv refuses a short query like C-006', async ({ request }) => {
    const res = await request.get('/api/cautare/csv?q=ab');
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: 'parametru_invalid', parametru: 'q' });
  });

  test('/explorator has one h1 that names the year and the node; the data table has scope and a caption', async ({ page }) => {
    await page.goto('/explorator?an=2025&domeniu=educatie_cultura&cod=65.02');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText('2025');
    await expect(h1).toContainText(/Invatamant/i); // the chapter's name as in the 2025 file
    const table = page.locator('main table').first();
    await expect(table.locator('caption')).toHaveCount(1);
    for (const scope of await table.locator('th').evaluateAll((ths) => ths.map((th) => th.getAttribute('scope')))) expect(scope).toMatch(/^(col|row)$/);
  });
});

test.describe('plan "Polish after the live check"', () => {
  test('the functional view has no Secțiune control at all (Q-006); the economic view keeps it', async ({ page }) => {
    for (const width of [1440, 360]) {
      await page.setViewportSize({ width, height: 800 });
      const bar = page.getByRole('navigation', { name: 'Filtre' });
      await page.goto('/explorator?an=2025');
      await expect(bar.getByText(/^Vedere/)).toBeVisible();
      await expect(page.getByText('Secțiune', { exact: false })).toHaveCount(0);
      await page.goto('/explorator?an=2025&view=economic');
      await expect(bar.getByText(/^Secțiune/)).toBeVisible();
    }
  });

  test('„← Înapoi un nivel” goes to the parent level and keeps the scroll; there is none at the root', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await page.goto('/explorator?an=2025');
    await expect(page.getByRole('link', { name: /Vezi detaliile/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Înapoi un nivel/ })).toHaveCount(0);
    await page.goto('/explorator?an=2025&domeniu=educatie_cultura');
    const back = page.getByRole('link', { name: /Înapoi un nivel/ });
    await expect(back).toBeVisible();
    await expect(page.getByRole('link', { name: /Vezi detaliile/ })).toBeVisible();
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await back.click();
    await expect(page).toHaveURL(/\/explorator\?an=2025$/);
    await expect(back).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  });

  test('search finds a word split across lines in the file; the name is shown as in the file, without the old note', async ({ page }) => {
    await page.goto('/cautare?q=dezvoltare a bugetului');
    await expect(page.getByText('dezvol- tare a bugetului', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('poate să nu fie găsit întreg')).toHaveCount(0);
  });
});

test.describe('plan "Polish after the second live check"', () => {
  test('the filter bar controls keep their place when the view changes; the Secțiune slot is reserved from 1240 px and at 360 px', async ({ page }) => {
    const boxes = async () => {
      const nav = page.getByRole('navigation', { name: 'Filtre' }).filter({ visible: true });
      await expect(nav).toHaveCount(1);
      return nav.locator(':scope > *').evaluateAll((els) =>
        els
          .filter((e) => getComputedStyle(e).display !== 'none')
          .map((e) => {
            const r = e.getBoundingClientRect();
            return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
          }),
      );
    };
    for (const width of [1440, 1240, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/explorator?an=2025');
      const functional = await boxes();
      await page.goto('/explorator?an=2025&view=economic');
      const economic = await boxes();
      expect(functional, `${width} px`).toEqual(economic);
      expect(functional.length, `${width} px`).toBe(4);
    }
    // 700-1239 px (Secțiune does not fit on one row there): no empty row in the functional view; in the
    // economic view Secțiune takes a new row and An, Vedere and Export CSV stay where they were.
    for (const width of [900, 1120]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/explorator?an=2025');
      const functional = await boxes();
      await page.goto('/explorator?an=2025&view=economic');
      const economic = await boxes();
      expect(functional, `${width} px`).toHaveLength(3);
      expect(economic, `${width} px`).toHaveLength(4);
      expect([economic[0], economic[1], economic[3]], `${width} px`).toEqual(functional);
      expect(economic[2]![1]!, `${width} px`).toBeGreaterThan(functional[0]![1]! + functional[0]![3]!);
    }
  });

  test('a legend under the treemap names only the colours drawn', async ({ page }) => {
    const domains = ['Drumuri și Transport', 'Apă, Canalizare și Mediu', 'Iluminat Public și Dezvoltare Locală', 'Educație și Cultură',
      'Asistență Socială și Sănătate', 'Administrație, Ordine Publică și Datorie', 'Agricultură și Alte Acțiuni Economice'];
    for (const width of [1440, 360]) {
      await page.setViewportSize({ width, height: 800 });
      const legend = page.getByRole('list', { name: 'Legenda culorilor' });
      await page.goto('/explorator?an=2025');
      await expect(legend).toBeVisible();
      await expect(legend.getByRole('listitem')).toHaveCount(7);
      for (const d of domains) await expect(legend.getByRole('listitem').filter({ hasText: d })).toHaveCount(1);
      await page.goto('/explorator?an=2025&domeniu=educatie_cultura');
      await expect(legend.getByRole('listitem')).toHaveText(['Educație și Cultură']);
      await page.goto('/explorator?an=2025&view=economic&cod=51.02');
      await expect(legend.getByRole('listitem')).toHaveText(['Funcționare', 'Investiții']);
      await page.goto('/explorator?an=2025&view=economic&cod=51.02&sectiune=investitii');
      await expect(legend.getByRole('listitem')).toHaveText(['Investiții']);
    }
  });

  test('capitals-only official names are shown in sentence case (D-023); the API keeps them as in the file', async ({ page, request }) => {
    await page.goto('/explorator?an=2025&domeniu=educatie_cultura');
    await expect(page.getByRole('table').getByRole('link', { name: 'Invatamant', exact: true })).toBeVisible();
    await page.goto('/explorator?an=2025&view=economic&cod=65.02&sectiune=investitii');
    await expect(page.getByRole('table')).toContainText(/Titlul XV active nefinanciare|Active nefinanciare/);
    await page.goto('/cautare?q=defalcate din tva');
    await expect(page.getByText('Sume defalcate din TVA').first()).toBeVisible();
    const api = await (await request.get('/api/explorator?an=2025&domeniu=educatie_cultura')).json();
    expect(api.copii.map((c: { denumire: string }) => c.denumire)).toContain('INVATAMANT');
  });
});
