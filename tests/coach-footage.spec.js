import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const clip = join(__dirname, 'fixtures/feed-video/clip.mp4');

test('review a clip privately and correct a single try on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  await page.route('**/api/coach/preview', (route) =>
    route.fulfill({ json: { assessment: { summary: 'Practice on flat ground.' }, sessions: [] } }),
  );
  await page.goto('/coach');
  await page.getByRole('combobox', { name: 'Sport' }).selectOption('skateboarding');
  await page.getByLabel('Goal', { exact: true }).fill('Clean landings');
  await page.getByLabel('Skill 1 name').fill('Ollie');
  await page.getByLabel('Landed', { exact: true }).fill('1');
  await page.getByLabel('Total attempts').fill('3');
  await page.getByText('Sun', { exact: true }).click();
  await page.getByRole('button', { name: 'Preview my plan' }).click();

  const panel = page.locator('details').filter({ hasText: 'Review a private clip' });
  await panel.locator('summary').click();
  const writes = [];
  page.on('request', (request) => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method())) writes.push(request.url());
  });
  const picker = panel.getByLabel('Choose a video');
  const video = panel.locator('video');
  const button = (name) => panel.getByRole('button', { name, exact: true });
  const status = panel.getByRole('status');
  const seek = async (time) => {
    await video.evaluate((player, seconds) => {
      player.currentTime = seconds;
    }, time);
    await expect(video).toHaveJSProperty('seeking', false);
  };
  await picker.setInputFiles(clip);
  await expect(video).toHaveAttribute('src', /^blob:/);
  const url = await video.getAttribute('src');
  await button('0.5×').click();
  await expect(video).toHaveJSProperty('playbackRate', 0.5);
  await seek(2);
  await button('Unclear').click();
  await expect(status).toContainText('0 landed · 0 missed · 1 unclear');
  await expect(status).toContainText('Film from farther back');
  await expect(button('Ask Kaori about these counts')).toHaveCount(0);
  await seek(2.2);
  await button('Missed').click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(status).toContainText('easier version');
  await seek(7);
  await button('Landed').click();
  await expect(status).toContainText('1 landed · 1 missed · 0 unclear');
  await expect(status).toContainText('Replay a make and a miss');
  await button('Compare frames at 0:02.0').click();
  await expect(button('1s after')).toBeEnabled();
  await expect(video).toHaveJSProperty('currentTime', 7);
  await button('0.25s before').click();
  await expect(video).toHaveJSProperty('currentTime', 1.75);
  await seek(11.5);
  await button('Unclear').click();
  await button('Compare frames at 0:11.5').click();
  await expect(panel.getByText(/Keep filming after landing/)).toBeVisible();
  await expect(button('1s after')).toBeDisabled();
  await button('Delete mark at 0:11.5').click();
  await expect(panel.locator('canvas')).toHaveCount(0);
  await button('Ask Kaori about these counts').click();
  const draft = page.getByRole('textbox', { name: 'Reply to Kaori' });
  await expect(draft).toHaveValue(/Ollie.*1 landed out of 2 clear tries/);
  await expect(draft).not.toHaveValue(/blob:|clip\.mp4/);
  await page.keyboard.press('Escape');
  await button('0:02.0 · Missed').click();
  await expect(video).toHaveJSProperty('currentTime', 2);
  await button('Delete mark at 0:02.0').click();
  await expect(status).toContainText('three clean finishes');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await button('Reset review').click();
  await expect(video).toHaveCount(0);
  await expect(picker).toHaveValue('');
  await expect
    .poll(() => page.evaluate(async (src) => Boolean(await fetch(src).catch(() => null)), url))
    .toBe(false);
  await picker.setInputFiles(clip);
  await expect(button('Landed')).toBeEnabled();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  expect(writes).toEqual([]);
});
