// D-022: light by default whatever the system setting; the header button switches the theme and
// the "tema" cookie keeps it; the server renders the class, so the first HTML has the right theme.
import { expect, test } from '@playwright/test';

test('light by default even with a dark system; the toggle sets the cookie; the HTML comes back dark', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 800 } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(248, 250, 252)'); // --bg-app light

  await page.getByRole('button', { name: 'Temă întunecată' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect((await context.cookies()).find((c) => c.name === 'tema')?.value).toBe('dark');
  await expect(page.getByRole('button', { name: 'Temă luminoasă' })).toBeVisible();

  const html = await (await page.request.get('/comparatii')).text();
  expect(html).toMatch(/<html[^>]*class="dark"/);
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 15, 23)'); // --bg-app dark

  await page.getByRole('button', { name: 'Temă luminoasă' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  expect((await context.cookies()).find((c) => c.name === 'tema')?.value).toBe('light');
  await context.close();
});

test('at 360 px the toggle is only the icon, with its name for screen readers', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Temă întunecată' });
  await expect(button).toBeVisible();
  expect(await button.evaluate((b) => (b as HTMLElement).innerText.trim())).toBe('');
});
