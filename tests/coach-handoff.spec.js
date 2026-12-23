import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('a coach draft stays editable and calendar titles distinguish review days', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  const messages = [];
  await page.route('**/api/**', (route) => {
    const req = route.request();
    if (req.url().endsWith('/coach/preview')) {
      return route.fulfill({
        json: {
          assessment: {
            summary: 'Aim for a clean rollaway.',
            skills: [{ name: 'Ollie', landed: 2, attempts: 10, reason: 'Build a consistent pop.' }],
          },
          sessions: [
            { date: '2027-01-02', focus: 'Ollie', type: 'practice', steps: ['Practice the pop.'] },
            { date: '2027-01-03', focus: 'Ollie', type: 'review', steps: ['Review your notes.'] },
          ],
          events: [],
          unscheduledSkills: ['Kickflip'],
        },
      });
    }
    if (req.method() === 'POST') messages.push(req.url());
    return route.fulfill({ json: {} });
  });
  await page.goto('/trickipedia');
  await page.getByRole('link', { name: /Plan a session with Kaori Coach/ }).click();
  await page.getByLabel('Goal', { exact: true }).fill('Rolling ollies');
  await page.getByLabel('Skill 1 name').fill('Ollie');
  await page.getByLabel('Landed', { exact: true }).fill('2');
  await page.getByLabel('Total attempts').fill('10');
  await page.getByText('Sun', { exact: true }).click();
  await page.getByText('Sat', { exact: true }).click();
  await page.getByRole('button', { name: 'Preview my plan' }).click();
  await expect(page.getByText('20% of reported attempts')).toBeVisible();
  await expect(page.getByText('Build a consistent pop.')).toBeVisible();
  await expect(page.getByText(/Outside this four-week plan/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByText('Download sessions').click();
  const body = await readFile(await (await download).path(), 'utf8');
  expect(body).toContain('SUMMARY:TrickBook: Practice - Ollie');
  expect(body).toContain('SUMMARY:TrickBook: Review - Ollie');
  await page.getByRole('button', { name: 'Ask Kaori about my next drill' }).click();
  const draft = page.getByRole('textbox', { name: 'Reply to Kaori' });
  await expect(draft).toHaveValue(/Ollie.*2 of 10.*Rolling ollies/);
  await draft.fill('An edited question');
  await expect(draft).toHaveValue('An edited question');
  expect(messages.filter((url) => url.includes('/messages'))).toEqual([]);
  expect(page.url()).not.toContain('Rolling');
});
