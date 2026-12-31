const { test, expect } = require('@playwright/test');

// Run with NEXT_PUBLIC_TURNSTILE_SITE_KEY=mock NEXT_PUBLIC_API_BASE_URL=/api.
test.beforeEach(async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.turnstile = {
        render: (container, options) => { window.challenge = options; return 'widget'; },
        remove: () => { delete window.challenge; }
      };`,
    }),
  );
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: {} }));
});

async function solve(page, action) {
  await page.waitForFunction((expected) => window.challenge?.action === expected, action);
  await page.evaluate(() => window.challenge.callback('proof'));
}

for (const path of ['/contact', '/questions-support']) {
  test(`${path} only sends with a contact proof and requires a new one on retry`, async ({
    page,
  }) => {
    const messages = [];
    await page.route('**/api/contact/send-email', (route) => {
      messages.push(route.request().postDataJSON());
      return route.fulfill({ status: 403, json: { error: 'Retry challenge' } });
    });
    await page.goto(path);
    await page.fill('input[name=name]', 'Rider');
    await page.fill('input[name=email]', 'rider@example.org');
    await page.fill('textarea[name=message]', 'I have a question');
    const send = page.locator('form button[type=submit]').first();
    await expect(send).toBeDisabled();
    await solve(page, 'contact');
    await send.click();
    await expect(page.getByText('Retry challenge')).toBeVisible();
    await expect(send).toBeDisabled();
    await expect(page.locator('textarea[name=message]')).toHaveValue('I have a question');
    expect(messages).toEqual([
      {
        name: 'Rider',
        email: 'rider@example.org',
        message: 'I have a question',
        turnstileToken: 'proof',
      },
    ]);
  });
}

test('signup sends only the address and challenge until the code step', async ({ page }) => {
  const requests = [];
  await page.route('**/api/users**', (route) => {
    requests.push(route.request().postDataJSON());
    return route.request().url().endsWith('request-verification')
      ? route.fulfill({ json: { challengeId: 'challenge' } })
      : route.fulfill({ status: 400, json: { error: 'Code expired' } });
  });
  await page.goto('/signup');
  await page.fill('#name', 'Test Rider');
  await page.fill('#email', 'Rider@example.org');
  await page.fill('#password', 'example-only');
  const send = page.getByRole('button', { name: 'Send verification code' });
  await expect(send).toBeDisabled();
  await solve(page, 'signup');
  await send.click();
  await page.fill('#code', '01234567');
  await expect(page.locator('#email')).toHaveAttribute('readonly', '');
  expect(requests).toEqual([{ email: 'rider@example.org', turnstileToken: 'proof' }]);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText('Code expired')).toBeVisible();
  expect(requests[1]).toMatchObject({ challengeId: 'challenge', verificationCode: '01234567' });
  await page.getByText('Change email or request another code').click();
  await expect(send).toBeDisabled();
});

test('recovery requires a fresh token after an error', async ({ page }) => {
  await page.route('**/api/users/forgot-password', (route) =>
    route.fulfill({ status: 403, json: { error: 'Retry challenge' } }),
  );
  await page.goto('/forgot-password');
  const send = page.getByRole('button', { name: 'Send Reset Link' });
  await page.fill('#email', 'rider@example.org');
  await expect(send).toBeDisabled();
  await solve(page, 'password_reset');
  await send.click();
  await expect(page.getByText('Retry challenge')).toBeVisible();
  await expect(send).toBeDisabled();
});

test('mobile bridge sends the signup token to the WebView', async ({ page }) => {
  await page.addInitScript(() => {
    window.ReactNativeWebView = {
      postMessage: (token) => {
        window.proof = token;
      },
    };
  });
  await page.goto('/mobile-challenge');
  await solve(page, 'signup');
  expect(await page.evaluate(() => window.proof)).toBe('proof');
});
