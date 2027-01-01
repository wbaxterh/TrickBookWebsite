export const goals = {
  tricks: 'Learn tricks',
  spots: 'Find spots',
  events: 'Find events',
  videos: 'Watch videos',
};

export function destination(sport, goal) {
  if (goal === 'events') return `/events?sport=${sport}`;
  if (goal === 'videos') return `/media?tab=couch&sport=${sport === 'surfing' ? 'surf' : sport}`;
  if (goal === 'tricks') return `/trickipedia/${sport}`;
  return `/spots?sport=${sport}`;
}

// Construct a local event route, never accept a URL supplied by the signup link.
export function eventReturnPath({ source, event }) {
  return source === 'event' &&
    typeof event === 'string' &&
    /^[a-z0-9][a-z0-9_-]{0,239}$/i.test(event)
    ? `/events/${event}`
    : null;
}

export function eventSignupLink(slug) {
  return eventReturnPath({ source: 'event', event: slug })
    ? `/signup?source=event&event=${slug}`
    : '/signup';
}
