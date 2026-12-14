import { createEventSavesStore, EVENT_SAVES_STORAGE_KEY } from '../eventSaves';

const rider = { userId: 'rider-a', token: 'test-token-a' };
const event = { _id: 'event-1', slug: 'weekend-jam' };

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

function setup(initial = null) {
  const data = new Map(
    initial === null ? [] : [[EVENT_SAVES_STORAGE_KEY, JSON.stringify(initial)]],
  );
  const storage = {
    getItem: jest.fn((key) => data.get(key) || null),
    setItem: jest.fn((key, value) => data.set(key, value)),
  };
  const api = {
    getSavedEventIds: jest.fn().mockResolvedValue([]),
    saveEvent: jest.fn().mockResolvedValue({ success: true }),
    unsaveEvent: jest.fn().mockResolvedValue({ success: true }),
  };
  const onSaved = jest.fn();
  const store = createEventSavesStore({ api, storage: () => storage, onSaved });
  const drafts = () => JSON.parse(data.get(EVENT_SAVES_STORAGE_KEY) || 'null');
  return { store, api, storage, data, onSaved, drafts };
}

it('migrates legacy browser saves, preserves them across reloads and imports them only once', async () => {
  const { store, api, drafts, storage } = setup([12, 'event-1', 'event-1']);
  await store.setSession(false);
  expect([...store.getSnapshot().savedIds]).toEqual(['12', 'event-1']);
  await store.toggle({ _id: 'event-2' });
  const reloaded = createEventSavesStore({ api, storage: () => storage });
  await reloaded.setSession(rider);
  expect(api.saveEvent).toHaveBeenCalledTimes(3);
  expect(drafts()).toEqual({ version: 2, guest: [], pending: {} });
  api.getSavedEventIds.mockResolvedValue(['12', 'event-1', 'event-2']);
  await reloaded.refresh();
  expect(api.saveEvent).toHaveBeenCalledTimes(3);
});

it('honors account removals on refresh instead of re-uploading cached account saves', async () => {
  const { store, api } = setup();
  api.getSavedEventIds.mockResolvedValue(['event-1']);
  await store.setSession(rider);
  expect(store.getSnapshot().savedIds.has('event-1')).toBe(true);
  api.getSavedEventIds.mockResolvedValue([]);
  await store.refresh();
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(api.saveEvent).not.toHaveBeenCalled();
});

it('hydrates account saves, serializes repeated clicks and only tracks successful actions', async () => {
  const { store, api, onSaved } = setup();
  api.getSavedEventIds.mockResolvedValue(['event-1']);
  await store.setSession(rider);
  const request = deferred();
  api.unsaveEvent.mockReturnValue(request.promise);
  const action = store.toggle(event);
  expect(store.getSnapshot().savedIds.has('event-1')).toBe(false);
  expect(store.getSnapshot().pendingIds.has('event-1')).toBe(true);
  await store.toggle(event);
  await store.refresh();
  expect(api.unsaveEvent).toHaveBeenCalledTimes(1);
  expect(api.getSavedEventIds).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
  request.resolve();
  await action;
  expect(onSaved).toHaveBeenCalledWith(event, false, 'account');
  expect(store.getSnapshot().pendingIds.size).toBe(0);
});

it('rolls back a failed save without undoing another event saved concurrently', async () => {
  const { store, api, onSaved } = setup();
  await store.setSession(rider);
  const request = deferred();
  api.saveEvent.mockImplementation((id) =>
    id === 'event-1' ? request.promise : Promise.resolve(),
  );
  const failed = store.toggle(event);
  await store.toggle({ _id: 'event-2' });
  request.reject(new Error('offline'));
  await failed;
  expect([...store.getSnapshot().savedIds]).toEqual(['event-2']);
  expect(store.getSnapshot().error).toContain('Try again');
  expect(onSaved).toHaveBeenCalledTimes(1);
});

it('rolls back failed unsaves and permits retry', async () => {
  const { store, api, onSaved } = setup();
  api.getSavedEventIds.mockResolvedValue(['event-1']);
  await store.setSession(rider);
  api.unsaveEvent.mockRejectedValueOnce(new Error('offline'));
  await store.toggle(event);
  expect(store.getSnapshot().savedIds.has('event-1')).toBe(true);
  expect(onSaved).not.toHaveBeenCalled();
  await store.toggle(event);
  expect(store.getSnapshot().savedIds.has('event-1')).toBe(false);
  expect(onSaved).toHaveBeenCalledTimes(1);
});

it('keeps failed guest imports scoped to the original account and retries only unfinished imports', async () => {
  const { store, api, drafts, onSaved } = setup(['event-1', 'event-2']);
  api.saveEvent.mockImplementation((id) =>
    id === 'event-2' ? Promise.reject(new Error('offline')) : Promise.resolve(),
  );
  await store.setSession(rider);
  expect(drafts().pending).toEqual({ 'rider-a': ['event-2'] });
  expect(store.getSnapshot().error).toContain('Some browser saves');
  expect(onSaved).not.toHaveBeenCalled();
  await store.setSession({ userId: 'rider-b', token: 'test-token-b' });
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(api.saveEvent).toHaveBeenCalledTimes(2);
  api.saveEvent.mockResolvedValue({ success: true });
  api.getSavedEventIds.mockResolvedValue(['event-1']);
  await store.setSession(rider);
  expect(api.saveEvent).toHaveBeenCalledTimes(3);
  expect(api.saveEvent).toHaveBeenLastCalledWith('event-2', rider.token);
  expect(drafts().pending).toEqual({});
});

it('does not leak account saves to guests or another account', async () => {
  const { store, api } = setup();
  await store.setSession(rider);
  await store.toggle(event);
  await store.setSession(false);
  expect(store.getSnapshot().savedIds.size).toBe(0);
  await store.setSession({ userId: 'rider-b', token: 'test-token-b' });
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(api.saveEvent).toHaveBeenCalledTimes(1);
});

it('ignores a late account fetch after switching accounts', async () => {
  const { store, api } = setup(['event-1']);
  const request = deferred();
  api.getSavedEventIds.mockReturnValueOnce(request.promise);
  const oldSession = store.setSession(rider);
  await store.setSession({ userId: 'rider-b', token: 'test-token-b' });
  request.resolve(['event-1']);
  await oldSession;
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(api.saveEvent).not.toHaveBeenCalled();
});

it('ignores a late mutation after logout and prevents saving while auth is loading', async () => {
  const { store, api, onSaved } = setup();
  await store.toggle(event);
  expect(api.saveEvent).not.toHaveBeenCalled();
  await store.setSession(rider);
  const request = deferred();
  api.saveEvent.mockReturnValue(request.promise);
  const action = store.toggle(event);
  await store.setSession(false);
  request.resolve();
  await action;
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(onSaved).not.toHaveBeenCalled();
});

it('blocks mutations when account saves cannot be loaded, then recovers on retry', async () => {
  const { store, api } = setup();
  api.getSavedEventIds.mockRejectedValueOnce(new Error('offline'));
  await store.setSession(rider);
  expect(store.getSnapshot().ready).toBe(false);
  await store.toggle(event);
  expect(api.saveEvent).not.toHaveBeenCalled();
  await store.refresh();
  expect(store.getSnapshot().ready).toBe(true);
  expect(store.getSnapshot().error).toBe('');
});

it('handles malformed browser storage and rolls back writes denied by the browser', async () => {
  const { store, storage, data, onSaved } = setup();
  data.set(EVENT_SAVES_STORAGE_KEY, '{bad json');
  await store.setSession(false);
  expect(store.getSnapshot().savedIds.size).toBe(0);
  storage.setItem.mockImplementation(() => {
    throw new Error('Storage disabled');
  });
  await store.toggle(event);
  expect(store.getSnapshot().savedIds.size).toBe(0);
  expect(store.getSnapshot().pendingIds.size).toBe(0);
  expect(store.getSnapshot().error).toContain('Allow browser storage');
  expect(onSaved).not.toHaveBeenCalled();
});

it('retains guest saves when claiming storage fails, without importing them to any account', async () => {
  const { store, storage, api, drafts } = setup(['event-1']);
  storage.setItem.mockImplementation(() => {
    throw new Error('Storage full');
  });
  await store.setSession(rider);
  expect(drafts()).toEqual(['event-1']);
  expect(api.saveEvent).not.toHaveBeenCalled();
  expect(store.getSnapshot().error).toContain('Could not sync browser saves');
});

it('does not resurrect a guest import after an explicit unsave', async () => {
  const { store, api, storage, drafts } = setup(['event-1']);
  const write = storage.setItem.getMockImplementation();
  storage.setItem.mockImplementationOnce(write).mockImplementationOnce(() => {
    throw new Error('Storage full');
  });
  await store.setSession(rider);
  expect(drafts().pending).toEqual({ 'rider-a': ['event-1'] });
  await store.toggle(event);
  expect(api.unsaveEvent).toHaveBeenCalledWith('event-1', rider.token);
  expect(drafts().pending).toEqual({});
  await store.refresh();
  expect(api.saveEvent).toHaveBeenCalledTimes(1);
  expect(store.getSnapshot().savedIds.size).toBe(0);
});
