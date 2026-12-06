export function normalizeCouchSports(sports, options) {
  const allowed = new Set(options.map(({ value }) => value).filter((value) => value !== 'all'));
  return [
    ...new Set(
      (Array.isArray(sports) ? sports : [])
        .filter((sport) => typeof sport === 'string')
        .map((sport) => sport.trim().toLowerCase())
        .map((sport) => (sport === 'surfing' ? 'surf' : sport))
        .filter((sport) => allowed.has(sport)),
    ),
  ];
}

export function mixCouchSports(sports, batches, limit = 8) {
  const seen = new Set();
  const result = [];
  for (let rank = 0; rank < Math.max(0, ...batches.map((batch) => batch.length)); rank++) {
    for (const [index, sport] of sports.entries()) {
      const video = batches[index]?.[rank];
      const id = video?._id || video?.slug;
      if (!id || seen.has(id) || !video.sportTypes?.includes(sport)) continue;
      seen.add(id);
      result.push(video);
      if (result.length === limit) return result;
    }
  }
  return result;
}
