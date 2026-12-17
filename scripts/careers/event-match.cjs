// Only collapse known X Games label variants. Keep stop, phase, division and discipline.
function eventKey(label, year, sport) {
  let text = label
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!/^(winter )?x games\b/.test(text)) return null;
  if (/\b(?:19|20)\d\d\b/.test(text) && !text.includes(String(year))) return null;
  text = text
    .replace(new RegExp(`\\b${year}\\b`, 'g'), ' ')
    .replace(
      /\b(monster energy|the real cost|americas navy|thayers|wendys|jeep|pacifico|toyota|on the sonic park course|sonic|stake)\b/g,
      ' ',
    )
    .replace(/\bskb\b/g, 'skateboard')
    .replace(/\bsbd\b/g, 'snowboard');
  if (sport === 'skateboarding') text = text.replace(/\bskateboard\b/g, ' ');
  if (sport === 'snowboarding') text = text.replace(/\bsnowboard\b/g, ' ');
  return text
    .replace(/\bfinals?\b/g, ' ')
    .replace(/\bmens\b/g, 'men')
    .replace(/\bwomens\b/g, 'women')
    .replace(/\s+/g, ' ')
    .trim();
}

function compareEvent(profile, row) {
  const key = eventKey(row.contest, row.year, profile.primarySport);
  if (!key) return null;
  const matches = [];
  for (const item of [...(profile.contestHistory || []), ...(profile.notableResults || [])]) {
    const label = item.contest || item.event;
    if (!label || Number(item.year) !== row.year) continue;
    const other = eventKey(label, row.year, profile.primarySport);
    if (!other) continue;
    const division = other.match(/\b(men|women)\b/)?.[0];
    const explicit = { men: 'men', women: 'women' }[item.division];
    const incoming = key.match(/\b(men|women)\b/)?.[0];
    if (incoming && (division || explicit) && incoming !== (division || explicit)) continue;
    const strip = (s) =>
      s
        .replace(/\b(men|women)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (strip(other) !== strip(key)) continue;
    const rank =
      item.placementNumber ||
      { gold: 1, silver: 2, bronze: 3 }[String(item.placement || item.medal).toLowerCase()];
    const status =
      rank && Number(rank) !== row.placementNumber
        ? 'conflict'
        : rank && other === key && item.contest
          ? 'duplicate'
          : 'possibleMatch';
    matches.push({ status, label, rank, sourceUrl: item.sourceUrl });
  }
  if (!matches.length) return null;
  const status = ['conflict', 'duplicate', 'possibleMatch'].find((s) =>
    matches.some((m) => m.status === s),
  );
  return { status, row, matches };
}
module.exports = { compareEvent };
