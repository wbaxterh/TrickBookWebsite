import { getEvents } from '../lib/apiEvents';
import { getSortedTricksDataOrThrow } from '../lib/apiTrickipedia';
import { escapeXml, sendXml } from '../lib/catalogSitemap';
import { SPORT_OPTIONS } from '../lib/eventFormatters';

export default function Sitemap() {
  return null;
}

async function getAllEvents(view) {
  const events = [];
  const seen = new Set();
  let cursor = null;

  do {
    const page = await getEvents({ view }, cursor);
    events.push(...page.events);
    cursor = page.nextCursor;
    if (cursor && seen.has(cursor)) throw new Error('Repeated event cursor');
    seen.add(cursor);
  } while (cursor && events.length < 50000);

  return events;
}

export async function getServerSideProps({ res }) {
  const trickPaths = new Set(['/trickipedia']);
  const [tricks, upcoming, archive] = await Promise.all([
    getSortedTricksDataOrThrow(),
    getAllEvents('upcoming'),
    getAllEvents('archive'),
  ]);
  for (const trick of tricks) {
    if (!trick.category || !trick.url) continue;
    const category = encodeURIComponent(trick.category.trim().toLowerCase().replace(/\s+/g, '-'));
    trickPaths.add(`/trickipedia/${category}`);
    trickPaths.add(`/trickipedia/${category}/${encodeURIComponent(trick.url)}`);
  }
  const events = [...upcoming, ...archive];

  const eventUrls = [
    ...new Map(events.filter((event) => event.slug).map((event) => [event.slug, event])).values(),
  ].map((event) => ({
    loc: `https://thetrickbook.com/events/${event.slug}`,
    priority: '0.8',
    lastmod: event.updatedAt || event.freshness?.lastVerifiedAt || event.lastSeenAt,
  }));
  const validSports = new Set(
    SPORT_OPTIONS.filter((sport) => sport.id !== 'all').map((sport) => sport.id),
  );
  const sportUrls = [
    ...new Set(
      events.flatMap((event) => event.sports || []).filter((sport) => validSports.has(sport)),
    ),
  ].map((sport) => ({
    loc: `https://thetrickbook.com/events/sport/${encodeURIComponent(sport)}`,
    priority: '0.7',
  }));
  const regionUrls = [...new Set(events.map((event) => event.venue?.region).filter(Boolean))].map(
    (region) => ({
      loc: `https://thetrickbook.com/events/region/${encodeURIComponent(region)}`,
      priority: '0.7',
    }),
  );
  const organizerUrls = uniqueLabels(events.map((event) => event.organizer?.name)).map(
    (organizer) => ({
      loc: `https://thetrickbook.com/events/organizer/${encodeURIComponent(organizer)}`,
      priority: '0.7',
    }),
  );
  const seriesUrls = uniqueLabels(events.map((event) => event.series)).map((series) => ({
    loc: `https://thetrickbook.com/events/series/${encodeURIComponent(series)}`,
    priority: '0.7',
  }));
  const urls = [
    { loc: 'https://thetrickbook.com/', priority: '1.0' },
    ...Array.from(trickPaths, (path) => ({
      loc: `https://thetrickbook.com${path}`,
      priority: '0.8',
    })),
    { loc: 'https://thetrickbook.com/events', priority: '0.9' },
    ...sportUrls,
    ...regionUrls,
    ...organizerUrls,
    ...seriesUrls,
    ...eventUrls,
    { loc: 'https://thetrickbook.com/media', priority: '0.9' },
  ];
  const entries = urls.map(({ loc, lastmod, priority }) => {
    const time = Date.parse(lastmod);
    const date = Number.isFinite(time) ? `<lastmod>${new Date(time).toISOString()}</lastmod>` : '';
    return `<url><loc>${escapeXml(loc)}</loc>${date}<priority>${priority}</priority></url>`;
  });
  return sendXml(res, 'urlset', entries, 'public, s-maxage=3600, stale-while-revalidate=86400');
}

function uniqueLabels(labels) {
  return [
    ...new Map(
      labels
        .map((label) => String(label || '').trim())
        .filter(Boolean)
        .map((label) => [label.toLocaleLowerCase('en-US'), label]),
    ).values(),
  ];
}
