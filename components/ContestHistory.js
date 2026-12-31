export function sourced(row) {
  if (!row || typeof row.publisher !== 'string' || !row.publisher.trim()) return false;
  try {
    return new URL(row.sourceUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

export function ResultSource({ result }) {
  if (!sourced(result)) return null;
  return (
    <a
      className="block text-sm underline"
      href={result.sourceUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {result.publisher}
    </a>
  );
}

export function sourcedResults(entries) {
  return Array.isArray(entries)
    ? entries.filter(
        (row) =>
          sourced(row) &&
          row.contest &&
          (row.placementNumber || row.placementText || (row.medal && row.medal !== 'none')),
      )
    : [];
}

export default function ContestHistory({ entries }) {
  const rows = sourcedResults(entries);
  if (!rows.length) return null;
  rows.sort((a, b) => (b.year || 0) - (a.year || 0));
  return (
    <details className="mb-8 rounded-xl border border-current/20 p-5">
      <summary className="cursor-pointer font-semibold">
        Contest history ({rows.length} sourced results)
      </summary>
      <ul className="mt-3 divide-y divide-current/20 text-sm">
        {rows.map((row) => (
          <li
            className="flex justify-between gap-3 py-3"
            key={[
              row.contest,
              row.year,
              row.division,
              row.placementNumber,
              row.placementText,
              row.sourceUrl,
            ].join(':')}
          >
            <div className="min-w-0 break-words">
              {row.year ? `${row.year} · ` : ''}
              {row.contest}
              {row.discipline && !row.contest.toLowerCase().includes(row.discipline.toLowerCase())
                ? ` · ${row.discipline}`
                : ''}
              <ResultSource result={row} />
            </div>
            <span className="font-semibold">
              {row.placementText || (row.placementNumber ? `#${row.placementNumber}` : row.medal)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
