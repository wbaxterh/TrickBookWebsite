import { expect, test } from '@playwright/test';

test('publish a self-reported portfolio, view it on mobile, and withdraw it', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  const userId = '0123456789abcdef01234567';
  const user = {
    _id: userId,
    name: 'Test member',
    network: true,
    sports: [],
    onboarding: { status: 'completed' },
  };
  const token = `e30.${Buffer.from(JSON.stringify({ userId })).toString('base64url')}.fixture`;
  const posts = Array.from({ length: 4 }, (_, i) => ({
    _id: `${i}123456789abcdef01234567`,
    mediaType: 'image',
    image: '/favicon.ico',
  }));
  let selected = [];
  await page.routeWebSocket(/thetrickbook/, (socket) => socket.close());
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ json: { user: { jwtToken: { token } } } }),
  );
  await page.route('https://api.thetrickbook.com/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/user/**', (route) => route.fulfill({ json: user }));
  await page.route('**/api/portfolios/**', (route) => {
    const req = route.request();
    expect(req.headers()['x-auth-token']).toBe(token);
    if (req.method() === 'DELETE') {
      selected = [];
      return route.fulfill({ status: 204 });
    }
    if (req.method() === 'PUT') {
      const body = req.postDataJSON();
      expect(body.adultConfirmed).toBe(true);
      selected = body.items.map(({ id, role }) => ({
        ...posts.find((post) => post._id === id),
        role,
      }));
      return route.fulfill({ json: { published: true } });
    }
    if (req.url().endsWith(userId)) return route.fulfill({ json: { samples: selected } });
    return route.fulfill({
      json: {
        canPublish: true,
        roles: ['Photography', 'Filming'],
        published: !!selected.length,
        selected,
        available: posts.slice(selected.length),
      },
    });
  });
  const open = async () => {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Preferences' }).click();
  };
  await open();
  const editor = page.getByRole('region', { name: 'Edit portfolio' });
  const choices = editor.getByRole('combobox');
  for (let i = 0; i < 3; i++) await choices.nth(i).selectOption('Photography');
  await expect(choices.nth(3)).toBeDisabled();
  const publish = editor.getByText('Publish portfolio', { exact: true });
  await expect(publish).toBeDisabled();
  await editor.getByRole('checkbox').check();
  await publish.click();
  await editor.getByText('View profile').click();
  await expect(page).toHaveURL(new RegExp(`/profile/${userId}$`), { timeout: 30000 });
  const work = page.getByRole('region', { name: 'Member portfolio' });
  await expect(work.getByText('Photography')).toHaveCount(3);
  await expect(work).toContainText('self-reported');
  expect(await work.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('link', { name: 'Manage portfolio' }).click();
  await expect(editor).toBeVisible({ timeout: 15000 });
  await editor.getByText('Remove portfolio').click();
  await expect(editor.getByText('Publish portfolio', { exact: true })).toBeVisible();
  expect(selected).toHaveLength(0);
});
