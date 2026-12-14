import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AuthContext } from '../../auth/AuthContext';
import { trackEventSaved } from '../../lib/analytics';
import * as api from '../../lib/apiEvents';
import { createEventSavesStore, EVENT_SAVES_STORAGE_KEY } from '../../lib/eventSaves';

const EventSavesContext = createContext(null);

export function EventSavesProvider({ children }) {
  const { loggedIn, token, userId } = useContext(AuthContext);
  const [store] = useState(() =>
    createEventSavesStore({ api, storage: () => window.localStorage, onSaved: trackEventSaved }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  useEffect(() => {
    const session =
      loggedIn === false ? false : loggedIn && token && userId ? { token, userId } : null;
    store.setSession(session);
    return () => {
      store.setSession(null);
    };
  }, [store, loggedIn, token, userId]);

  useEffect(() => {
    const refresh = () => {
      store.refresh();
    };
    const onStorage = (event) => {
      if (event.key === EVENT_SAVES_STORAGE_KEY || event.key === null) refresh();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [store]);

  return (
    <EventSavesContext.Provider
      value={{ ...state, toggleSave: store.toggle, retry: store.refresh }}
    >
      {children}
    </EventSavesContext.Provider>
  );
}

export function useEventSaves() {
  return useContext(EventSavesContext);
}

export function EventSaveFeedback() {
  const { error, retry, syncing } = useEventSaves();
  if (!error) return null;
  return (
    <div
      role="alert"
      aria-label="Event saves"
      className="my-3 text-sm text-red-600 dark:text-red-400"
    >
      <p>{error}</p>
      <button type="button" onClick={retry} disabled={syncing} className="mt-1 min-h-11 underline">
        Retry syncing saves
      </button>
    </div>
  );
}
