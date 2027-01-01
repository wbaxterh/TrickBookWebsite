import { expect, test } from '@playwright/test';

const STORAGE_KEY = 'trickbook:saved-events';
const event = {
  _id: 'event-save-fixture',
  slug: 'event-save-fixture',
  title: 'Weekend Skate Jam',
  description: 'A fixture for saved-event journeys.',
  sports: ['skateboarding'],
  startAt: '2027-06-12T12:00:00Z',
  timezone: 'UTC',
  venue: { city: 'San Diego', region: 'CA' },
  organizer: { name: 'Local Riders' },
};

// Decoded only by the local client; every backend request is intercepted below.
const encodeSegment = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = [
  encodeSegment({ alg: 'HS256', typ: 'JWT' }),
  encodeSegment({ userId: 'fixture-rider', name: 'Fixture Rider' }),
  'fixture',
].join('.');

async function signIn(context) {
  await context.addCookies([{ name: 'token', value: token, url: test.info().project.use.baseURL }]);
}

async function mockEvents(page, initial = []) {
  const state = { saved: new Set(initial), mutations: [], failLoad: false, failWrite: false };
  await page.route('**/api/auth/session', (route) => route.fulfill({ json: {} }));
  await page.routeWebSocket(/api\.thetrickbook\.com/, (socket) => socket.close());
  await page.route('https://api.thetrickbook.com/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/events') {
      return route.fulfill({ json: { events: [event], totalCount: 1, nextCursor: null } });
    }
    if (path === '/api/events/saved') {
      return route.fulfill({
        status: state.failLoad ? 503 : 200,
        json: { eventIds: [...state.saved] },
      });
    }
    if (path === `/api/events/${event._id}/save`) {
      expect(request.headers()['x-auth-token']).toBe(token);
      state.mutations.push(request.method());
      if (state.failWrite) return route.fulfill({ status: 503, json: { error: 'Unavailable' } });
      if (request.method() === 'POST') state.saved.add(event._id);
      else state.saved.delete(event._id);
      return route.fulfill({ json: { success: true } });
    }
    return route.fulfill({ json: { greeting: 'What are you learning next?' } });
  });
  // Client-side detail navigation gets deterministic SSR props, with no live API dependency.
  await page.route('**/_next/data/**/events/event-save-fixture.json*', (route) =>
    route.fulfill({
      json: { pageProps: { event, relatedEvents: [], resolvedSpot: null }, __N_SSP: true },
    }),
  );
  return state;
}

const cardSave = (page) => page.getByRole('button', { name: `Save ${event.title}`, exact: true });
const cardUnsave = (page) =>
  page.getByRole('button', { name: `Remove ${event.title} from saved events`, exact: true });

async function openDetails(page) {
  await page.getByRole('link', { name: `View ${event.title}`, exact: true }).click();
  // Next dev may need to compile this route on the first navigation.
  await page.waitForURL(`**/events/${event.slug}`);
}

for (const viewport of [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px saved events`, () => {
    test.use({ viewport });

    test('guest save survives detail navigation and reload; detail unsave updates the list', async ({
      page,
    }) => {
      const state = await mockEvents(page);
      await page.goto('/events');
      await cardSave(page).click();
      await expect(cardUnsave(page)).toHaveAttribute('aria-pressed', 'true');
      await openDetails(page);
      const detailSave = page.getByRole('button', { name: 'Event saved', exact: true });
      await expect(detailSave).toHaveAttribute('aria-pressed', 'true');
      const prompt = page.getByText(/Saved in this browser/);
      await expect(prompt.getByRole('link', { name: 'Join TrickBook' })).toHaveAttribute(
        'href',
        `/signup?source=event&event=${event.slug}`,
      );
      await expect(prompt.getByRole('link', { name: 'sign in' })).toHaveAttribute(
        'href',
        `/login?callbackUrl=${encodeURIComponent(`/events/${event.slug}`)}`,
      );
      await detailSave.click();
      await page.getByRole('link', { name: 'Back to Events', exact: true }).click();
      await expect(cardSave(page)).toHaveAttribute('aria-pressed', 'false');
      await cardSave(page).click();
      await page.reload();
      await expect(cardUnsave(page)).toHaveAttribute('aria-pressed', 'true');
      expect(state.mutations).toEqual([]);
    });

    test('account hydration and save changes stay consistent across list tabs and details', async ({
      page,
      context,
    }) => {
      const state = await mockEvents(page, [event._id]);
      await signIn(context);
      await page.goto('/events');
      await expect(cardUnsave(page)).toBeEnabled();
      await cardUnsave(page).click();
      await expect(cardSave(page)).toBeEnabled();
      await page.getByRole('button', { name: /^All events/ }).click();
      await expect(cardSave(page)).toHaveAttribute('aria-pressed', 'false');
      await openDetails(page);
      await page.getByRole('button', { name: 'Save event', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Event saved', exact: true })).toBeEnabled();
      await page.getByRole('link', { name: 'Back to Events', exact: true }).click();
      await expect(cardUnsave(page)).toHaveAttribute('aria-pressed', 'true');
      expect(state.mutations).toEqual(['DELETE', 'POST']);
      await page.reload();
      await expect(cardUnsave(page)).toBeEnabled();
      expect(state.mutations).toEqual(['DELETE', 'POST']);
    });
  });
}

test('guest saves import on login once, respect remote removal and do not leak after logout', async ({
  page,
  context,
}) => {
  const state = await mockEvents(page);
  await page.goto('/events');
  await cardSave(page).click();
  await signIn(context);
  await page.reload();
  await expect(cardUnsave(page)).toBeEnabled();
  expect(state.mutations).toEqual(['POST']);
  state.saved.clear();
  await page.reload();
  await expect(cardSave(page)).toBeEnabled();
  expect(state.mutations).toEqual(['POST']);
  await cardSave(page).click();
  await expect(cardUnsave(page)).toBeEnabled();
  await context.clearCookies();
  await page.reload();
  await expect(cardSave(page)).toBeEnabled();
  expect(state.mutations).toEqual(['POST', 'POST']);
});

test('failed hydration blocks changes; failed saves roll back and can be retried', async ({
  page,
  context,
}) => {
  const state = await mockEvents(page);
  state.failLoad = true;
  await signIn(context);
  await page.goto('/events');
  await expect(page.getByRole('alert', { name: 'Event saves' })).toContainText(
    'Could not load your saved events',
  );
  await expect(cardSave(page)).toBeDisabled();
  state.failLoad = false;
  await page.getByRole('button', { name: 'Retry syncing saves' }).click();
  await expect(cardSave(page)).toBeEnabled();
  state.failWrite = true;
  await cardSave(page).click();
  await expect(page.getByRole('alert', { name: 'Event saves' })).toContainText(
    'Could not update your account save',
  );
  await expect(cardSave(page)).toHaveAttribute('aria-pressed', 'false');
  state.failWrite = false;
  await cardSave(page).click();
  await expect(cardUnsave(page)).toBeEnabled();
  await expect(page.getByRole('alert', { name: 'Event saves' })).toHaveCount(0);
  expect(state.mutations).toEqual(['POST', 'POST']);
});

test('blocked browser writes do not report a successful guest save', async ({ page }) => {
  await mockEvents(page);
  await page.addInitScript((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new Error('Storage disabled for test');
      return original.call(this, name, value);
    };
  }, STORAGE_KEY);
  await page.goto('/events');
  await cardSave(page).click();
  await expect(page.getByRole('alert', { name: 'Event saves' })).toContainText(
    'Could not save in this browser',
  );
  await expect(cardSave(page)).toHaveAttribute('aria-pressed', 'false');
});
