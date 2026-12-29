import Link from 'next/link';
import { useEffect, useState } from 'react';
import { spotDetailHref } from '../lib/eventSpot';

const api = (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api').replace(
  /\/+$/,
  '',
);

export function useVerifiedPerformances(kind, id) {
  const [result, setResult] = useState(null);
  const url = `${api}/performances/${kind}/${id}?include=landings`;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then((items) => {
        if (!controller.signal.aborted && Array.isArray(items)) setResult({ url, items });
      })
      .catch(() => {}); // Optional editorial section; keep the underlying page usable.
    return () => controller.abort();
  }, [url, id]);
  return result?.url === url ? result.items : [];
}

export default function VerifiedPerformances({ kind, id }) {
  const items = useVerifiedPerformances(kind, id);
  return <PerformanceList kind={kind} items={items} />;
}

export function PerformanceList({ kind, items }) {
  if (!items.length) return null;
  return (
    <section
      className="my-6 rounded-xl border border-current/20 p-5"
      aria-label="Verified performances"
    >
      <h2 className="text-xl font-bold">Verified performances</h2>
      {items.map(
        ({
          id: key,
          trick,
          landing,
          performedOn,
          sport,
          rider,
          film,
          spot,
          sourceUrl,
          startSeconds,
          videoId,
        }) => {
          const time = `${Math.floor(startSeconds / 60)}:${String(startSeconds % 60).padStart(2, '0')}`;
          const category = trick?.category.toLowerCase().replace(/\s+/g, '-');
          const filmPath = `/media/couch/${encodeURIComponent(film.slug)}`;
          const link = (type, path, label) =>
            kind === type ? (
              label
            ) : (
              <Link href={path} className="underline underline-offset-4">
                {label}
              </Link>
            );
          return (
            <div key={key} className="mt-4">
              <p className="font-semibold">
                {link('rider', `/riders/${encodeURIComponent(rider.slug)}`, rider.name)} ·{' '}
                {trick ? (
                  link(
                    'trick',
                    `/trickipedia/${category}/${encodeURIComponent(trick.url)}`,
                    trick.name,
                  )
                ) : (
                  <span className="capitalize">
                    {sport} {landing}
                  </span>
                )}
              </p>
              <p className="my-2">
                {link('spot', spotDetailHref(spot), spot.name)}
                {spot.city && `, ${spot.city}`}
              </p>
              <p>In {link('film', filmPath, film.title)}</p>
              {performedOn && (
                <time dateTime={performedOn} className="text-sm">
                  {new Date(performedOn).toLocaleDateString('en-US', {
                    dateStyle: 'long',
                    timeZone: 'UTC',
                  })}
                </time>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <a
                  className="rounded-lg bg-yellow-400 px-4 py-3 font-bold text-black"
                  href={`https://www.youtube.com/watch?v=${videoId}&t=${startSeconds}s`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Watch at {time} on YouTube
                </a>
                <a
                  className="text-sm underline"
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source: {new URL(sourceUrl).hostname.replace(/^www\./, '')}
                </a>
              </div>
            </div>
          );
        },
      )}
    </section>
  );
}
