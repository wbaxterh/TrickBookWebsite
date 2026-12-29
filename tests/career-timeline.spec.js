import { expect, test } from '@playwright/test';

test('share a sourced career and find undated footage on mobile', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/performances/rider/*', (route) =>
    route.fulfill({
      json: [
        {
          id: 'clip',
          trick: { name: 'Ollie', category: 'Skateboarding', url: 'ollie' },
          spot: { name: 'Test stairs', state: 'California', _id: 'spot' },
          rider: { name: 'Yuto Horigome', slug: 'yuto-horigome-skateboarding' },
          film: { title: 'Test edit', slug: 'test', releaseYear: 2024 },
          videoId: 'abcdefghijk',
          startSeconds: 74,
          sourceUrl: 'https://example.org/edit',
        },
      ],
    }),
  );
  await page.goto('/riders/yuto-horigome-skateboarding', { waitUntil: 'domcontentloaded' });
  const timeline = page.getByRole('region', { name: 'Career timeline' });
  await expect(timeline.getByRole('link', { name: 'X Games' }).first()).toHaveAttribute(
    'href',
    /^https:\/\/www.xgames.com\//,
  );
  await timeline.getByText('Link to timeline').click();
  await expect(page).toHaveURL(/#career$/);
  await timeline.getByText('Show full timeline').click();
  const undated = timeline.getByRole('heading', { name: 'Undated' }).locator('..');
  await expect(undated.getByText('Watch landing')).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=abcdefghijk&t=74s',
  );
  expect(await timeline.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await timeline.getByText('Show less').click();
  await expect(undated).toHaveCount(0);
});
