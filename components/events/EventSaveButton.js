import { Bell, Check, Loader2 } from 'lucide-react';
import { useContext } from 'react';
import { AuthContext } from '../../auth/AuthContext';
import { getEventId } from '../../lib/eventSaves';
import { Button } from '../ui/button';
import { EventSaveFeedback, useEventSaves } from './EventSavesProvider';

export default function EventSaveButton({ event }) {
  const { loggedIn } = useContext(AuthContext);
  const { savedIds, pendingIds, ready, syncing, toggleSave } = useEventSaves();
  const eventId = getEventId(event);
  const saved = savedIds.has(eventId);
  const busy = pendingIds.has(eventId);

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        className="w-full mt-2"
        onClick={() => toggleSave(event)}
        disabled={!ready || syncing || busy}
        aria-pressed={saved}
        aria-busy={busy}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        ) : saved ? (
          <Check className="h-4 w-4 mr-2 text-emerald-500" />
        ) : (
          <Bell className="h-4 w-4 mr-2" />
        )}
        {saved ? 'Event saved' : 'Save event'}
      </Button>
      <EventSaveFeedback />
      {saved && loggedIn === false && (
        <p className="mt-2 text-xs text-muted-foreground">
          Saved in this browser. Sign in to keep it with your account.
        </p>
      )}
    </div>
  );
}
