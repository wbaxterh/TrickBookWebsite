import { expect, test } from '@playwright/test';

for (const status of ['pending', 'legacy', 'completed', 'skipped']) {
  test(`rider setup: ${status}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = [encode({ alg: 'HS256' }), encode({ userId: 'rider' }), 'fixture'].join('.');
    await page.route('**/api/auth/session', (route) =>
      route.fulfill({ json: { user: { jwtToken: { token } } } }),
    );
    await page.routeWebSocket(/thetrickbook/, (s) => s.close());
    await page.route('https://api.thetrickbook.com/**', (r) =>
      r.fulfill({ json: { events: [], eventIds: [] } }),
    );
    let attempts = 0;
    await page.route('**/api/user/me', (route) =>
      route.fulfill({
        json: { id: 'rider', sports: [], onboarding: status === 'legacy' ? null : { status } },
      }),
    );
    await page.route('**/api/user/me/onboarding', (route) => {
      const body = route.request().postDataJSON();
      attempts++;
      if (status === 'legacy') {
        expect(body).toEqual({ skipped: true });
        return route.fulfill({ json: { onboarding: { status: 'skipped' } } });
      }
      expect(body).toEqual({ sports: ['skateboarding', 'bmx'], goal: 'events' });
      return route.fulfill({
        status: attempts === 1 ? 503 : 200,
        json: { ...body, onboarding: { status: 'completed' } },
      });
    });
    const loaded = page.waitForResponse((r) => r.url().endsWith('/api/user/me'));
    await page.goto('/events');
    await loaded;
    const dialog = page.getByRole('dialog', { name: 'What do you ride?' });
    if (status === 'pending') {
      for (const name of [/Skateboarding/, /BMX/, /Find events/])
        await dialog.getByRole('button', { name }).first().click();
      await dialog.getByRole('button', { name: 'Find events' }).last().click();
      await expect(dialog.getByRole('alert')).toBeVisible();
      await dialog.getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByRole('combobox', { name: 'Sport', exact: true })).toHaveValue(
        'skateboarding',
      );
      expect(attempts).toBe(2);
    } else if (status === 'legacy') {
      await page.getByRole('button', { name: 'Not now', exact: true }).click();
      await expect(page.getByText(/Pick your sports for better/)).toBeHidden();
      expect(attempts).toBe(1);
    }
    await expect(dialog).toBeHidden();
  });
}
