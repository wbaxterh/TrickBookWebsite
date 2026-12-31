import { Bell, Check, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useContext } from 'react';
import { AuthContext } from '../../auth/AuthContext';
import { getEventId } from '../../lib/eventSaves';
import { eventSignupLink } from '../../lib/onboarding';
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
        <p className="mt-2 text-sm text-muted-foreground">
          Saved in this browser.{' '}
          <Link className="underline font-semibold" href={eventSignupLink(event.slug)}>
            Join TrickBook
          </Link>{' '}
          or{' '}
          <Link
            className="underline font-semibold"
            href={{ pathname: '/login', query: { callbackUrl: `/events/${event.slug}` } }}
          >
            sign in
          </Link>{' '}
          to keep it across devices.
        </p>
      )}
    </div>
  );
}
