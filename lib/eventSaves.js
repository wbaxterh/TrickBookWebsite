export const EVENT_SAVES_STORAGE_KEY = 'trickbook:saved-events';

export function getEventId(event) {
  return String(event._id || event.slug || '');
}

function normalizeIds(value) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((id) => typeof id === 'string' || typeof id === 'number').map(String),
        ),
      ]
    : [];
}

function withSaved(ids, id, saved) {
  const next = new Set(ids);
  if (saved) next.add(id);
  else next.delete(id);
  return next;
}

// Only guest saves and unfinished guest imports live in storage. Account saves
// always come from the API, so an old browser cache cannot resurrect an unsave.
function readDrafts(storage) {
  let value;
  try {
    value = JSON.parse(storage().getItem(EVENT_SAVES_STORAGE_KEY) || 'null');
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return {
    guest: normalizeIds(Array.isArray(value) ? value : value?.guest),
    pending:
      value?.version === 2 && value.pending && typeof value.pending === 'object'
        ? value.pending
        : {},
  };
}

export function createEventSavesStore({ api, storage, onSaved = () => {} }) {
  const listeners = new Set();
  let session = null;
  let generation = 0;
  let state = {
    savedIds: new Set(),
    pendingIds: new Set(),
    ready: false,
    syncing: false,
    error: '',
  };

  function publish(update) {
    state = { ...state, ...update };
    listeners.forEach((listener) => {
      listener();
    });
  }

  function writeDrafts(drafts) {
    storage().setItem(EVENT_SAVES_STORAGE_KEY, JSON.stringify({ version: 2, ...drafts }));
  }

  function claimGuestSaves(owner) {
    const drafts = readDrafts(storage);
    const ids = [...new Set([...normalizeIds(drafts.pending[owner]), ...drafts.guest])];
    if (drafts.guest.length) {
      drafts.pending[owner] = ids;
      drafts.guest = [];
      // Claim before any network request so switching accounts cannot import
      // the same guest saves into a different rider's account.
      writeDrafts(drafts);
    }
    return ids;
  }

  function clearPending(owner, ids) {
    const drafts = readDrafts(storage);
    const pending = normalizeIds(drafts.pending[owner]);
    if (!pending.some((id) => ids.has(id))) return;
    const remaining = pending.filter((id) => !ids.has(id));
    if (remaining.length) drafts.pending[owner] = remaining;
    else delete drafts.pending[owner];
    writeDrafts(drafts);
  }

  async function syncAccount(account, run) {
    let pending = [];
    let error = '';
    try {
      pending = claimGuestSaves(account.userId);
    } catch (_error) {
      error = 'Could not sync browser saves. Allow browser storage and retry.';
    }
    const savedIds = new Set(normalizeIds(await api.getSavedEventIds(account.token)));
    if (run !== generation) return;
    const results = await Promise.allSettled(
      pending.map(async (id) => {
        if (!savedIds.has(id)) await api.saveEvent(id, account.token);
        return id;
      }),
    );
    if (run !== generation) return;
    const imported = new Set();
    results.forEach((result) => {
      if (result.status === 'fulfilled') {
        savedIds.add(result.value);
        imported.add(result.value);
      } else {
        error = 'Some browser saves could not sync to your account. Retry to finish syncing.';
      }
    });
    try {
      if (imported.size) clearPending(account.userId, imported);
    } catch (_error) {
      error = 'Account saves are up to date, but browser sync could not finish. Retry syncing.';
    }
    publish({ savedIds, ready: true, syncing: false, error });
  }

  async function refresh() {
    if (session === null || state.syncing || state.pendingIds.size) return;
    const run = generation;
    publish({ syncing: true, error: '' });
    try {
      if (session) {
        await syncAccount(session, run);
      } else {
        publish({ savedIds: new Set(readDrafts(storage).guest), ready: true, syncing: false });
      }
    } catch (_error) {
      if (run !== generation) return;
      publish({
        ready: !session,
        syncing: false,
        error: session
          ? 'Could not load your saved events. Retry before changing saves.'
          : 'Browser storage is unavailable. Allow storage to keep your saved events.',
      });
    }
  }

  async function persistChoice(account, id, saved) {
    if (account) {
      // An explicit choice supersedes an unfinished guest import. Clear it
      // before the request, including on unsave, to prevent later resurrection.
      clearPending(account.userId, new Set([id]));
      if (saved) await api.saveEvent(id, account.token);
      else await api.unsaveEvent(id, account.token);
    } else {
      const drafts = readDrafts(storage);
      writeDrafts({ ...drafts, guest: [...withSaved(drafts.guest, id, saved)] });
    }
  }

  async function updateChoice(account, id, saved, run) {
    try {
      await persistChoice(account, id, saved);
      return true;
    } catch (_error) {
      if (run !== generation) return;
      publish({
        savedIds: withSaved(state.savedIds, id, !saved),
        error: account
          ? 'Could not update your account save. Try again.'
          : 'Could not save in this browser. Allow browser storage and try again.',
      });
      return;
    } finally {
      if (run === generation) {
        const pendingIds = new Set(state.pendingIds);
        pendingIds.delete(id);
        publish({ pendingIds });
      }
    }
  }

  async function toggle(event) {
    const id = getEventId(event);
    if (!id || !state.ready || state.syncing || state.pendingIds.has(id)) return;
    const account = session;
    const run = generation;
    const saved = !state.savedIds.has(id);
    const savedIds = withSaved(state.savedIds, id, saved);
    publish({ savedIds, pendingIds: new Set([...state.pendingIds, id]), error: '' });
    const success = await updateChoice(account, id, saved, run);
    // Count successful rider actions, not optimistic updates or automatic imports.
    if (!success || run !== generation) return;
    try {
      onSaved(event, saved, account ? 'account' : 'browser');
    } catch (_error) {}
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    setSession(nextSession) {
      generation += 1;
      session = nextSession;
      publish({
        savedIds: new Set(),
        pendingIds: new Set(),
        ready: false,
        syncing: false,
        error: '',
      });
      return refresh();
    },
    refresh,
    toggle,
  };
}
