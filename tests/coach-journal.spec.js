import { expect, test } from '@playwright/test';

const key = 'trickbook:coach:journal:v1';
const stored = (page) => page.evaluate((key) => localStorage.getItem(key), key);
const journal = (page) => page.getByRole('region', { name: 'Ride journal' });

test('sign-in resolves before a rider can enter counts', async ({ page, baseURL }) => {
  const payload = Buffer.from(JSON.stringify({ userId: 'rider-fixture' })).toString('base64url');
  await page
    .context()
    .addCookies([{ name: 'token', value: `e30.${payload}.fixture`, url: baseURL }]);
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/auth/session', async (route) => {
    await gate;
    await route.fulfill({ json: {} });
  });
  await page.goto('/coach', { waitUntil: 'domcontentloaded' });
  const goal = page.getByLabel('Goal', { exact: true });
  await expect(page.getByText('Checking your sign-in…')).toBeVisible();
  await expect(goal).toBeDisabled();
  release();
  await goal.fill('Rolling ollies');
  await expect(goal).toHaveValue('Rolling ollies');
});

test('account baseline is opt-in, loads on a new visit and can be forgotten', async ({
  page,
  baseURL,
}) => {
  const payload = Buffer.from(JSON.stringify({ userId: 'rider-fixture', name: 'Rider' })).toString(
    'base64url',
  );
  await page
    .context()
    .addCookies([{ name: 'token', value: `e30.${payload}.fixture`, url: baseURL }]);
  let saved = null;
  await page.route('**/api/coach/memory', (route) => {
    const req = route.request();
    if (req.method() === 'PUT') {
      const data = req.postDataJSON();
      expect(Object.keys(data).sort()).toEqual([
        'availability',
        'goal',
        'remember',
        'skills',
        'sport',
      ]);
      saved = { ...data, savedAt: '2026-12-23T12:00:00Z' };
    }
    if (req.method() === 'DELETE') saved = null;
    return route.fulfill({ json: { baseline: saved } });
  });
  await preview(page);
  expect(saved).toBeNull();
  await page.getByText('Remember for chat and Live').click();
  await expect(page.getByText('Saved for Kaori chat and Live.')).toBeVisible();
  expect(await stored(page)).toBeNull();
  await page.reload();
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByText('Use saved counts').click();
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('Ollie');
  await page.getByText('Forget coaching baseline').click();
  await expect(page.getByText('Coaching baseline deleted.')).toBeVisible();
  expect(saved).toBeNull();
});

async function preview(page) {
  const requests = [];
  await page.route('**/api/**', (route) =>
    route.request().url().endsWith('/coach/memory')
      ? route.fallback()
      : route.fulfill({ json: {} }),
  );
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  await page.route('**/api/coach/preview', (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        assessment: { summary: `Plan number ${requests.length}` },
        sessions: [
          { date: '2027-01-03', focus: 'Ollie', steps: ['Warm up'], url: 'https://bad.test' },
          { date: '2027-01-10', focus: 'Ollie', type: 'review' },
        ],
        guides: [{ name: 'Ollie', webUrl: 'https://thetrickbook.com/trickipedia/ollie' }],
        events: [],
      },
    });
  });
  await page.goto('/coach');
  await page.getByLabel('Goal', { exact: true }).fill('Clean landings');
  await page.getByLabel('Skill 1 name').fill('Ollie');
  await page.getByLabel('Landed', { exact: true }).fill('2');
  await page.getByLabel('Total attempts').fill('5');
  await page.getByText('Sun', { exact: true }).click();
  await page.getByRole('button', { name: 'Preview my plan' }).click();
  await expect(journal(page).getByText(/Anyone sharing/)).toBeVisible();
  return requests;
}

test('opt-in journal resumes offline data and previews counts without notes or replacement', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const requests = await preview(page);
  const panel = journal(page);
  expect(await stored(page)).toBeNull();
  await panel.getByText('Save plan on this device').click();
  await panel.getByLabel('Landed').fill('4');
  await panel.getByLabel('Attempts').fill('3');
  await panel.getByText('Complete session').click();
  await expect(panel.getByRole('alert')).toContainText('exceed attempts');
  await panel.getByLabel('Attempts').fill('6');
  await panel.getByLabel('Notes').fill('Keep shoulders square');
  await panel.getByText('Complete session').click();
  await expect(panel).toContainText('1 of 2 sessions complete');
  const before = await stored(page);
  expect(before).not.toMatch(/calendar|https:|VEVENT/i);
  await page.reload();
  await panel.getByText('Resume saved plan').click();
  await panel.getByLabel('Session', { exact: true }).selectOption('0');
  await expect(panel.getByLabel('Notes')).toHaveValue('Keep shoulders square');
  expect(requests).toHaveLength(1);
  await panel.getByText('Preview adapted plan').click();
  await expect(page.getByText('Plan number 2')).toBeVisible();
  expect(requests[1]).toEqual({
    ...requests[0],
    skills: [{ name: 'Ollie', landed: 6, attempts: 11 }],
  });
  page.once('dialog', (dialog) => dialog.dismiss());
  await panel.getByText('Replace saved plan').click();
  expect(await stored(page)).toBe(before);
  await page.evaluate(() => localStorage.setItem('other', 'keep'));
  page.once('dialog', (dialog) => dialog.accept());
  await panel.getByText('Delete local journal').click();
  expect(await stored(page)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('other'))).toBe('keep');
});

test('restore rebuilds calendar, drops injected links and refuses invalid dates', async ({
  page,
}) => {
  await preview(page);
  const panel = journal(page);
  await panel.getByText('Save plan on this device').click();
  const data = JSON.parse(await stored(page));
  data.plan.calendar = 'BEGIN:VALARM';
  data.plan.guides = [{ name: 'Injected', webUrl: 'javascript:alert(1)' }];
  const inject = async () => {
    await page.evaluate(
      ([k, value]) => localStorage.setItem(k, value),
      [key, JSON.stringify(data)],
    );
    await page.reload();
  };
  await inject();
  await panel.getByText('Resume saved plan').click();
  await expect(page.getByText('Plan number 1')).toBeVisible();
  await expect(page.getByText('Injected')).toHaveCount(0);
  const link = await page.getByText('Download sessions').getAttribute('href');
  expect(decodeURIComponent(link)).toContain('DTSTART;VALUE=DATE:20270103');
  expect(link).not.toContain('VALARM');
  data.plan.sessions[0].date = '2027-02-31';
  await inject();
  await expect(panel).toContainText('Can’t read');
  await expect(panel.getByText('Resume saved plan')).toHaveCount(0);
});
