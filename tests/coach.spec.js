import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const event = {
  title: 'Sunday Jam',
  slug: 'sunday-jam',
  startAt: '2027-01-04T01:00:00Z',
  timezone: 'America/Los_Angeles',
  registrationStatus: 'invite_only',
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
    { date: '2027-01-09', focus: 'Repeat\nBEGIN:VEVENT', type: 'review', steps: [] },
  ],
  events: [
    event,
    { ...event, title: 'Open park', slug: 'park', timeTba: true, registrationStatus: 'unknown' },
  ],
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

test.describe('server-rendered coach', () => {
  test.use({ javaScriptEnabled: false });

  test('without JavaScript rider details cannot be entered or submitted by GET', async ({
    page,
  }) => {
    await page.goto('/coach');
    const form = page.locator('form').filter({ has: page.locator('#goal') });
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form.getByText('Enable JavaScript to preview your plan.')).toBeVisible();
    await expect(form.getByRole('combobox')).toBeDisabled();
    await expect(form.locator('#goal')).toBeDisabled();
    await expect(form.locator('[name=skill]')).toBeDisabled();
    await expect(form.locator('#region')).toBeDisabled();
    await expect(form.getByRole('button', { name: 'Preview my plan' })).toBeDisabled();
  });
});

async function enterSkill(page, sport = 'snowboarding') {
  await page.goto('/coach');
  await page.getByRole('combobox', { name: 'Sport' }).selectOption(sport);
  await page.getByLabel('Goal', { exact: true }).fill('Clean landings');
  await page.getByLabel('Skill 1 name').fill('Ollie');
  await page.getByLabel('Landed', { exact: true }).fill('2');
  await page.getByLabel('Total attempts').fill('5');
}

test('switching sports clears the goal and all skills but keeps the schedule and region', async ({
  page,
}) => {
  await enterSkill(page);
  await page.getByText('Sun', { exact: true }).click();
  await page.getByLabel('State or province').fill('California');
  await page.getByRole('button', { name: /Add skill/ }).click();
  await page.getByLabel('Skill 2 name').fill('Carve');
  await page.getByRole('combobox', { name: 'Sport' }).selectOption('surfing');
  await expect(page.getByLabel('Goal', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Skill 2 name')).toHaveCount(0);
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('');
  await expect(page.getByLabel('Landed', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Total attempts')).toHaveValue('');
  await expect(page.getByLabel('Sunday')).toBeChecked();
  await expect(page.getByLabel('State or province')).toHaveValue('California');
});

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
  await expect(page.getByText(/finish balanced and in control/)).toBeVisible();
  await expect(page.getByText(/Review · Recovery \(no riding\)/)).toBeVisible();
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
  await expect(jam).toContainText('Registration: invite only');
  await expect(page.getByRole('link', { name: /Open park/ })).toContainText(
    'Registration: check with organizer',
  );
  const events = await page.getByRole('heading', { name: 'Events to explore' }).boundingBox();
  const sessions = await page.getByRole('heading', { name: 'Session breakdown' }).boundingBox();
  expect(events.y).toBeLessThan(sessions.y);
  await expect(jam).toContainText('Jan 3, 2027 · 5:00 PM');
  await expect(page.getByRole('link', { name: /Open park/ })).toContainText('Time TBA');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const download = page.waitForEvent('download');
  await page.getByText('Download sessions').click();
  const file = await readFile(await (await download).path(), 'utf8');
  expect(file.match(/^BEGIN:VEVENT/gm)).toHaveLength(2);
  expect(file).toContain('DTSTART;VALUE=DATE:20270103');
  expect(file).toContain('SUMMARY:TrickBook: Practice - Pop\\, pause\\; roll away');
  expect(file).toContain('SUMMARY:TrickBook: Review - Repeat\\nBEGIN:VEVENT');
  expect(file).toContain('DESCRIPTION:Warm up on flat ground');
  expect(file).not.toContain('California');
  await page.getByText('Edit plan').click();
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('Ollie');
  await expect(page.getByLabel('State or province')).toHaveValue('California');
  await expect(page.getByLabel('Saturday')).toBeChecked();
  await expect(page.getByLabel('Sunday')).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Sport' })).toHaveValue('snowboarding');
});

test('opening either event link leaves the original plan available for editing', async ({
  page,
  context,
}) => {
  await context.route(/\/events(\/sunday-jam)?\/?$/, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Events' }),
  );
  await page.route('**/api/coach/preview', (route) => route.fulfill({ json: preview }));
  await enterSkill(page);
  await page.getByText('Sun', { exact: true }).click();
  await page.getByRole('button', { name: 'Preview my plan' }).click();
  for (const name of [/Sunday Jam/, /Browse events/]) {
    const link = page.getByRole('complementary').getByRole('link', { name });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const opened = context.waitForEvent('page');
    await link.click();
    const tab = await opened;
    await tab.close();
    await expect(page).toHaveURL(/\/coach$/);
    await expect(page.getByText(preview.assessment.summary)).toBeVisible();
  }
  await page.getByText('Edit plan').click();
  await expect(page.getByLabel('Goal', { exact: true })).toHaveValue('Clean landings');
  await expect(page.getByLabel('Landed', { exact: true })).toHaveValue('2');
});

test('only an explicitly saved preview resumes with editable rider inputs', async ({ page }) => {
  await page.route('**/api/coach/preview', (route) => route.fulfill({ json: preview }));
  await enterSkill(page);
  await page.getByText('Sun', { exact: true }).click();
  await page.getByLabel('State or province').fill('California');
  await page.getByRole('button', { name: 'Preview my plan' }).click();
  const save = page.getByRole('button', { name: 'Save plan on this device' });
  await expect(save).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('trickbook:coach:journal:v1'))).toBeNull();
  await save.click();
  await page.reload();
  await page.getByRole('button', { name: 'Resume saved plan' }).click();
  await expect(page.getByText('Download sessions')).toBeVisible();
  await page.getByText('Edit plan').click();
  await expect(page.getByRole('combobox', { name: 'Sport' })).toHaveValue('snowboarding');
  await expect(page.getByLabel('Goal', { exact: true })).toHaveValue('Clean landings');
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('Ollie');
  await expect(page.getByLabel('Landed', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('Total attempts')).toHaveValue('5');
  await expect(page.getByLabel('Sunday')).toBeChecked();
  await expect(page.getByLabel('State or province')).toHaveValue('California');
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
        unscheduledSkills: ['Kickflip'],
        nextStep: 'Repeat the baseline set.',
      },
    });
  });
  await enterSkill(page, 'skateboarding');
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
  await expect(page.getByText(/Outside this four-week plan: Kickflip/)).toBeVisible();
  await expect(page.getByText('Foundation for Kickflip')).toBeVisible();
  await page.getByText('Edit plan').click();
  await expect(page.getByLabel('Skill 1 name')).toHaveValue('Ollie');
  await expect(page.getByLabel('Skill 2 name')).toHaveValue('Kickflip');
  await expect(
    page.getByRole('group', { name: 'Skill 2', exact: true }).getByLabel('Landed'),
  ).toHaveValue('0');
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
