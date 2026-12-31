import { expect, test } from '@playwright/test';

test('follow a photography credit to its source and back to the correct edit', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  const path = '/media/couch/cult-crew-lil-juice-el-toro';
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const section = page.getByRole('region', { name: 'Production credits' });
  await expect(section.getByRole('listitem').filter({ hasText: 'VEESH' })).toContainText('Filming');
  await section.getByRole('link', { name: 'Chris Eiland' }).click();
  await expect(page).toHaveURL(/\/creators\/chris-eiland-bmx$/, { timeout: 30000 });
  const main = page.getByRole('main').filter({ hasText: 'Production credits' }).last();
  await expect(main.getByRole('heading', { name: 'Chris Eiland' })).toBeVisible();
  await expect(main).toContainText('Photography');
  await expect(main).not.toContainText('Filming');
  await expect(main.getByText('Cult Crew', { exact: true })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=hpOFOVA-eaQ',
  );
  expect(await main.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await main.getByRole('link', { name: /battles el toro/i }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(section).toBeVisible();
});
