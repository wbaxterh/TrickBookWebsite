import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const event = {
  title: 'Sunday Jam',
  slug: 'sunday-jam',
  startAt: '2027-01-04T01:00:00Z',
  timezone: 'America/Los_Angeles',
};
const preview = {
  assessment: { summary: 'Work on consistency.' },
  sessions: [
    {
      date: '2027-01-03',
      focus: 'Pop, pause; roll away',
      type: 'practice',
      phase: 'Build',
      minutes: 20,
      steps: ['Warm up on flat ground'],
    },
    { date: '2027-01-09', focus: 'Repeat\nBEGIN:VEVENT' },
  ],
  events: [event, { ...event, title: 'Open park', slug: 'park', timeTba: true }],
  guides: [
    {
      name: 'Ollie',
      webUrl: 'https://thetrickbook.com/trickipedia/ollie',
      foundationFor: 'Kickflip',
    },
    { name: 'Bad host', webUrl: 'https://thetrickbook.com.example.org/trickipedia/ollie' },
    { name: 'Bad path', webUrl: 'https://thetrickbook.com/trickipedia/../admin' },
  ],
};

test.use({ timezoneId: 'America/Los_Angeles' });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  await page.clock.setFixedTime(new Date('2027-01-04T01:00:00Z'));
});

async function enterSkill(page) {
  await page.goto('/coach');
  await page.getByRole('combobox', { name: 'Sport' }).selectOption('snowboarding');
  await page.getByLabel('Goal', { exact: true }).fill('Clean landings');
  await page.getByLabel('Skill 1 name').fill('Ollie');
  await page.getByLabel('Landed', { exact: true }).fill('2');
  await page.getByLabel('Total attempts').fill('5');
}

test('mobile preview uses rider dates, venue times and a sessions-only calendar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const requests = [];
  await page.route('**/api/coach/preview', (route) => {
    requests.push([route.request().method(), route.request().postDataJSON()]);
    return route.fulfill({ json: preview });
  });
  await enterSkill(page);
  await page.getByText('Sun', { exact: true }).click();
  await page.getByText('Sat', { exact: true }).click();
  await page.getByLabel('State or province').fill(' California ');
  await page.getByRole('button', { name: 'Preview my plan' }).click();
  await expect(page.getByText(preview.assessment.summary)).toBeVisible();
  expect(requests).toEqual([
    [
      'POST',
      {
        sport: 'snowboarding',
        goal: 'Clean landings',
        availability: [0, 6],
        skills: [{ name: 'Ollie', landed: 2, attempts: 5 }],
        startDate: '2027-01-03',
        region: 'California',
      },
    ],
  ]);
  await expect(page.getByText('Sun, Jan 3', { exact: true })).toBeVisible();
  await expect(page.getByText('Build · Practice · 20 min')).toBeVisible();
  await expect(page.getByText('Warm up on flat ground')).toBeVisible();
  await expect(page.getByRole('link', { name: /Foundation for Kickflip/ })).toHaveAttribute(
    'href',
    preview.guides[0].webUrl,
  );
  await expect(page.getByRole('link', { name: /Bad/ })).toHaveCount(0);
  const jam = page.getByRole('link', { name: /Sunday Jam/ });
  await expect(jam).toHaveAttribute('href', '/events/sunday-jam');
  await expect(jam).toContainText('Jan 3, 2027 · 5:00 PM');
  await expect(page.getByRole('link', { name: /Open park/ })).toContainText('Time TBA');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const download = page.waitForEvent('download');
  await page.getByText('Download sessions').click();
  const file = await readFile(await (await download).path(), 'utf8');
  expect(file.match(/^BEGIN:VEVENT/gm)).toHaveLength(2);
  expect(file).toContain('DTSTART;VALUE=DATE:20270103');
  expect(file).toContain('Pop\\, pause\\; roll away');
  expect(file).toContain('DESCRIPTION:Warm up on flat ground');
  expect(file).not.toContain('California');
  await page.getByText('Edit plan').click();
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('Ollie');
});

test('mobile riders can combine a goal and its foundation without losing counts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const skills = [
    { name: 'Ollie', landed: 2, attempts: 5 },
    { name: 'Kickflip', landed: 0, attempts: 0 },
  ];
  const requests = [];
  await page.route('**/api/coach/preview', (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        ...preview,
        assessment: { ...preview.assessment, skills: [...skills].reverse() },
        nextStep: 'Repeat the baseline set.',
      },
    });
  });
  await enterSkill(page);
  await page.getByRole('combobox', { name: 'Sport' }).selectOption('skateboarding');
  await page.getByLabel('Goal', { exact: true }).fill('Kickflip');
  await page.getByText('Sun', { exact: true }).click();
  const region = page.getByLabel('State or province');
  await region.fill('x'.repeat(65));
  await expect(region).toHaveValue('x'.repeat(64));
  await region.clear();
  const add = page.getByRole('button', { name: /Add skill/ });
  await add.click();
  await page.getByLabel('Skill 2 name').fill('Remove this');
  await add.click();
  const third = page.getByRole('group', { name: 'Skill 3', exact: true });
  await third.getByRole('textbox').fill(' oLLie ');
  await third.getByLabel('Landed').fill('1');
  await third.getByLabel('Total attempts').fill('0');
  await page.getByRole('button', { name: 'Remove skill 2' }).click();
  const submit = page.getByRole('button', { name: 'Preview my plan' });
  await submit.click();
  await expect(page.getByText(/Use a unique name/)).toBeVisible();
  await page.getByLabel('Skill 2 name').fill(' Kickflip ');
  await submit.click();
  await expect(page.getByText(/Skill 2: Landings/)).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.getByRole('group', { name: 'Skill 2', exact: true }).getByLabel('Landed').fill('0');
  await submit.click();
  await expect(page.getByText(/Repeat the baseline set/)).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].skills).toEqual(skills);
  expect(requests[0]).not.toHaveProperty('region');
  await expect(page.locator('dt')).toHaveText(['Kickflip', 'Ollie']);
  await expect(page.locator('dd')).toHaveText(['0 of 0 landed', '2 of 5 landed']);
  await expect(page.getByText('Foundation for Kickflip')).toBeVisible();
  await page.getByText('Edit plan').click();
  for (let i = 2; i < 10; i++) await add.click();
  await expect(add).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('validation, retry and event outage preserve the rider’s work', async ({ page }) => {
  let count = 0;
  await page.route('**/api/coach/preview', (route) => {
    count++;
    return count === 1
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { ...preview, calendarUnavailable: true, events: [] } });
  });
  await enterSkill(page);
  const submit = page.getByRole('button', { name: 'Preview my plan' });
  await submit.click();
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toContainText('riding day');
  await page.getByText('Sun', { exact: true }).click();
  await page.getByLabel('Total attempts').fill('1');
  await submit.click();
  await expect(alert).toContainText('Landings');
  expect(count).toBe(0);
  await page.getByLabel('Total attempts').fill('3');
  await submit.click();
  await expect(alert).toContainText('try again');
  await submit.click();
  await expect(page.getByText(/calendar is unavailable/)).toBeVisible();
  await expect(page.getByText('Download sessions')).toBeVisible();
});
