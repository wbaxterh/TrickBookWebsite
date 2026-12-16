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
