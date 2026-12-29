import Link from 'next/link';
import { useState } from 'react';
import { ResultSource, sourced, sourcedResults } from './ContestHistory';

function editorialEntries(rider) {
  const rows = [];
  for (const result of sourcedResults(rider.contestHistory)) {
    const place =
      result.placementText ||
      (result.placementNumber ? `#${result.placementNumber}` : result.medal);
    rows.push({
      year: result.year,
      kind: 'Contest',
      title: [place, result.contest, result.discipline, result.division]
        .filter(Boolean)
        .join(' · '),
      source: result,
    });
  }
  for (const entry of rider.notableResults || []) {
    if (sourced(entry) && entry.detail) {
      rows.push({ year: entry.year, kind: 'Highlight', title: entry.detail, source: entry });
    }
  }
  return rows;
}

function milestones(rider, performances) {
  const rows = editorialEntries(rider);
  for (const credit of rider.couchCredits || []) {
    if (!credit.filmSlug || !credit.filmTitle || !['film', 'edit'].includes(credit.releaseType))
      continue;
    rows.push({
      year: credit.releaseYear,
      kind: credit.releaseType === 'edit' ? 'Edit release' : 'Film release',
      title: [credit.filmTitle, credit.role].filter(Boolean).join(' · '),
      path: `/media/couch/${encodeURIComponent(credit.filmSlug)}`,
    });
  }
  for (const item of performances) {
    rows.push({
      year: item.performedOn?.slice(0, 4),
      kind: 'Verified performance',
      title: `${item.trick?.name || item.landing} at ${item.spot.name}`,
      clip: `https://www.youtube.com/watch?v=${item.videoId}&t=${item.startSeconds}s`,
    });
  }
  const years = new Map();
  for (const row of rows) {
    const year = /^\d{4}$/.test(row.year) ? Number(row.year) : 0;
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(row);
  }
  return [...years].sort(([a], [b]) => b - a);
}

export default function CareerTimeline({ rider, performances }) {
  const years = milestones(rider, performances);
  const [expanded, setExpanded] = useState(false);
  if (!years.length) return null;
  return (
    <section
      id="career"
      aria-label="Career timeline"
      className="mb-8 scroll-mt-24 rounded-xl border p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Career timeline</h2>
        <a className="text-sm underline" href="#career">
          Link to timeline
        </a>
      </div>
      {(expanded ? years : years.slice(0, 2)).map(([year, rows]) => (
        <div key={year} className="mt-5 grid gap-3 sm:grid-cols-[6rem_1fr]">
          <h3 className="font-bold">{year || 'Undated'}</h3>
          <ul className="min-w-0 space-y-4 border-l-2 border-yellow-500 pl-4">
            {rows.map(({ kind, title, source, clip, path }) => (
              <li
                key={[kind, title, source?.sourceUrl, clip, path].join(':')}
                className="break-words"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {kind}
                </p>
                {path ? (
                  <Link href={path} className="underline">
                    {title}
                  </Link>
                ) : (
                  <p>{title}</p>
                )}
                {source && <ResultSource result={source} />}
                {clip && (
                  <a
                    className="text-sm underline"
                    href={clip}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Watch landing
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {years.length > 2 && (
        <button
          type="button"
          className="mt-4 py-2 font-semibold underline"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show less' : 'Show full timeline'}
        </button>
      )}
    </section>
  );
}
