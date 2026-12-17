import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles' });

test('a stair gap keeps its local calendar date and links to footage without inventing a trick', async ({
  page,
}) => {
  test.setTimeout(90_000); // The first film request compiles the Next.js page and loads its catalog entry.
  const film = { slug: 'the-7-year-lyon-25-battle-2024', title: 'The 7 Year LYON 25 Battle' };
  const rider = { slug: 'kristian-albrecht-scooter', name: 'Kristian Albrecht' };
  const spot = {
    _id: '69a7595539cad265ad807e40',
    name: 'Lyon 25 Stair',
    state: 'Auvergne-Rhône-Alpes',
  };
  await page.route('**/performances/film/*', (route) =>
    route.fulfill({
      json:
        new URL(route.request().url()).searchParams.get('include') === 'landings'
          ? [
              {
                id: 'gap',
                film,
                rider,
                spot,
                trick: null,
                sport: 'scooter',
                landing: 'Stair gap',
                performedOn: '2024-06-23',
                startSeconds: 862,
                videoId: 'L8WbYfC6p6w',
                sourceUrl: 'https://www.youtube.com/watch?v=GN4DdVNEg4A',
              },
            ]
          : [],
    }),
  );
  await page.goto(`/media/couch/${film.slug}`, { waitUntil: 'domcontentloaded' });
  const section = page.getByRole('region', { name: 'Verified performances' });
  await expect(section).toContainText(/scooter stair gap/i);
  await expect(section.locator('time')).toHaveText('June 23, 2024');
  await expect(section.getByRole('link', { name: rider.name })).toHaveAttribute(
    'href',
    `/riders/${rider.slug}`,
  );
  await expect(section.getByRole('link', { name: spot.name })).toHaveAttribute(
    'href',
    new RegExp(`id=${spot._id}$`),
  );
  await expect(section.locator('a[href*="trickipedia"]')).toHaveCount(0);
  await expect(section.getByRole('link', { name: 'Watch at 14:22 on YouTube' })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=L8WbYfC6p6w&t=862s',
  );
  expect(await section.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});
