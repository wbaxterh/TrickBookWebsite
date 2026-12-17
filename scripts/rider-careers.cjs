// Read-only research. Redirect stdout to a review file, never directly to an importer.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const { compareEvent } = require('./careers/event-match.cjs');
const api = 'https://api.thetrickbook.com/api/riders/editorial';
const fields = [
  'contestHistory',
  'notableResults',
  'signatureTricks',
  'contributions',
  'videoParts',
  'couchCredits',
  'sourceEvidence',
];
const sports = {
  skateboarding: /\b(skateboard|skb)\b/i,
  bmx: /\bbmx\b/i,
  skiing: /\bski(ing)?\b/i,
  snowboarding: /\bsnowboard(ing)?\b/i,
  mtb: /\b(mtb|mountain bike)\b/i,
};
const organizers = {
  skateboarding: ['World Skate', 'Street League Skateboarding', 'X Games'],
  bmx: ['UCI BMX Freestyle', 'Simple Session', 'X Games'],
  scooter: ['World Skate Scootering', 'FISE', 'OHLAY Brand'],
  surfing: ['World Surf League', 'International Surfing Association'],
  skiing: ['FIS', 'X Games'],
  snowboarding: ['FIS', 'X Games', 'Natural Selection Tour'],
  mtb: ['UCI Mountain Bike World Series', 'Crankworx'],
  wakeboarding: ['IWWF', 'World Wake Association'],
  rollerblading: ['World Skate Roller Freestyle', 'FISE'],
};
function sourcePlan(rider) {
  const handles = new Set(
    (rider.sourceEvidence || [])
      .map(
        (s) => s.url?.match(/^https:\/\/(?:www\.)?xgames\.com\/athletes\/([a-z0-9-]+)\/?$/i)?.[1],
      )
      .filter(Boolean),
  );
  const eligible = rider.profileType === 'editorial' && rider.claimStatus === 'unclaimed';
  return {
    name: rider.canonicalName,
    slug: rider.slug,
    sport: rider.primarySport,
    leads: organizers[rider.primarySport] || [],
    ...(eligible && handles.size === 1 && Object.hasOwn(sports, rider.primarySport)
      ? { xgames: [...handles][0] }
      : {}),
    needsIdentityReview: !eligible || handles.size > 1,
  };
}
const normalize = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
async function get(path) {
  const response = await fetch(api + path, { signal: AbortSignal.timeout(30000) });
  assert(response.ok, `Directory returned ${response.status}`);
  return response.json();
}
async function audit() {
  const riders = [];
  let total;
  for (let page = 1; ; page++) {
    const data = await get(`?limit=48&page=${page}`);
    total ??= data.total;
    assert(
      data.page === page && total === data.total && data.items.length,
      'Directory changed; retry',
    );
    for (const r of data.items) {
      const counts = Object.fromEntries(fields.map((k) => [k, r[k]?.length || 0]));
      riders.push({
        ...sourcePlan(r),
        counts,
        missing: fields.filter((k) => !counts[k]),
      });
    }
    if (page === data.pages) break;
  }
  assert.equal(new Set(riders.map((r) => r.slug)).size, total);
  assert.equal(riders.length, total);
  return {
    total,
    missing: Object.fromEntries(fields.map((k) => [k, riders.filter((r) => !r.counts[k]).length])),
    noResults: riders.filter((r) => !r.counts.contestHistory && !r.counts.notableResults).length,
    linkedXGames: riders.filter((r) => r.xgames).length,
    riders: riders.sort((a, b) => b.missing.length - a.missing.length),
  };
}
function parseXGames({ name, title, rows }, profile, sourceUrl) {
  assert.equal(normalize(name), normalize(profile.canonicalName), 'Athlete mismatch');
  assert(normalize(title).startsWith(`${normalize(name)} x games`), 'Unexpected athlete page');
  assert(rows.length, 'No history rows');
  const results = [],
    held = [];
  for (const row of rows) {
    const [summary, raw] = row;
    const match = summary?.match(/^(\d+)(?:st|nd|rd|th)\s+((?:Winter )?X Games.*?)\s+(\d{4})$/i);
    const discipline = raw
      ?.replace(/^Monster Energy /i, '')
      .replace(/\bSKB\b/i, 'Skateboard')
      .replace(/\bSBD\b/i, 'Snowboard')
      .replace(/Best Tric$/i, 'Best Trick')
      .replace(/^WOMEN'S SKATEBOARD STREET/, "Women's Skateboard Street");
    if (
      !match ||
      !discipline ||
      !sports[profile.primarySport]?.test(discipline) ||
      !+match[1] ||
      Number(match[1]) >= 99 ||
      +match[3] > new Date().getUTCFullYear()
    ) {
      held.push(row);
      continue;
    }
    results.push({
      contest: `${match[2]}: ${discipline}`,
      year: +match[3],
      placementNumber: +match[1],
      publisher: 'X Games',
      sourceUrl,
    });
  }
  return { results, held };
}
function reconcile(profile, results) {
  const seen = new Map();
  const key = (r) => `${normalize(r.contest)}:${r.year}`;
  for (const existing of profile.contestHistory || [])
    seen.set(key(existing), existing.placementNumber);
  const additions = [];
  for (const row of results) {
    assert(
      Number.isInteger(row.year) && row.year >= 1900 && row.year <= new Date().getUTCFullYear(),
    );
    assert(
      Number.isInteger(row.placementNumber) &&
        row.placementNumber > 0 &&
        row.publisher &&
        row.contest.trim(),
    );
    assert.equal(new URL(row.sourceUrl).protocol, 'https:');
    if (seen.has(key(row))) {
      assert.equal(seen.get(key(row)), row.placementNumber, `Conflicting placement: ${key(row)}`);
      continue;
    }
    seen.set(key(row), row.placementNumber);
    additions.push({ ...row, sport: profile.primarySport });
  }
  return additions.sort((a, b) => b.year - a.year);
}
async function research(plan) {
  assert(plan.batchId && plan.riders.length > 0 && plan.riders.length <= 15);
  const report = { batchId: plan.batchId, riders: [], review: [] };
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
  try {
    for (const spec of plan.riders) {
      const { slug, name, sport, xgames, events = [] } = spec;
      assert(!report.riders.some((r) => r.slug === slug));
      const profile = await get('/' + encodeURIComponent(slug));
      assert(
        profile.profileType === 'editorial' && profile.claimStatus === 'unclaimed',
        'Review claimed profiles separately',
      );
      assert(
        profile.slug === slug && profile.canonicalName === name && profile.primarySport === sport,
        'Check rider identity',
      );
      const results = [],
        sources = [],
        held = [];
      if (xgames) {
        assert(/^[a-z0-9-]+$/.test(xgames));
        const url = `https://www.xgames.com/athletes/${xgames}/`;
        const page = await browser.newPage();
        const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
        assert(response.ok() && page.url() === url, `Check ${url}`);
        const title = await page.title();
        const heading = await page.locator('h1').innerText();
        const rows = await page
          .locator('table tr')
          .evaluateAll((trs) =>
            trs.map((tr) => Array.from(tr.cells, (c) => c.textContent.trim().replace(/\s+/g, ' '))),
          );
        const data = parseXGames({ title, name: heading, rows }, profile, url);
        results.push(...data.results);
        held.push(...data.held);
        sources.push({ title, publisher: 'X Games', url, claimTags: ['contest results'] });
        await page.close();
      }
      for (const event of events) {
        const { source, contest, year, placementNumber } = event;
        const evidence = spec.sources[source];
        assert(evidence?.title && evidence.publisher && evidence.url, 'Missing reviewed source');
        results.push({
          contest,
          year,
          placementNumber,
          publisher: evidence.publisher,
          sourceUrl: evidence.url,
        });
        if (!sources.includes(evidence)) sources.push(evidence);
      }
      const matched = [];
      const contestHistory = reconcile(
        profile,
        results.filter((row) => {
          const match = compareEvent(profile, row);
          if (!match) return true;
          matched.push(match);
          return false;
        }),
      );
      const notableResults = [];
      for (const highlight of spec.highlights || []) {
        const row = results.find((r) => r.contest === highlight.event && r.year === highlight.year);
        assert(row, `No supporting row for ${highlight.event}`);
        const place = row.placementNumber;
        assert(place <= 3);
        const placement =
          row.publisher === 'X Games' || highlight.medal === true
            ? ['', 'Gold', 'Silver', 'Bronze'][place]
            : ['', '1st', '2nd', '3rd'][place];
        const exists = profile.notableResults.find(
          (r) => normalize(r.event) === normalize(row.contest) && r.year === row.year,
        );
        if (exists) {
          assert.equal(exists.placement, placement);
          continue;
        }
        notableResults.push({
          event: row.contest,
          year: row.year,
          ...(highlight.detail ? { detail: highlight.detail } : {}),
          placement,
          sourceUrl: row.sourceUrl,
          publisher: row.publisher,
        });
      }
      report.review.push({
        slug,
        held,
        matched,
        sourceRows: results.length,
        existing: profile.contestHistory.length,
        identity: profile._id,
      });
      report.riders.push({
        slug,
        contestHistory,
        notableResults,
        sourceEvidence: sources.filter(
          (s) =>
            !profile.sourceEvidence.some(
              (e) => e.url.replace(/\/$/, '') === s.url.replace(/\/$/, ''),
            ),
        ),
      });
    }
  } finally {
    await browser.close();
  }
  return report;
}
async function dotReview() {
  const { total, noResults, linkedXGames, riders } = await audit();
  const queue = [],
    failures = [];
  const counts = { candidates: 0, held: 0, duplicate: 0, possibleMatch: 0, conflict: 0 };
  for (const spec of riders.filter((r) => r.xgames)) {
    const { name, slug, sport, xgames } = spec;
    try {
      const report = await research({ batchId: `review-${slug}`, riders: [spec] });
      const { held, matched } = report.review[0];
      const candidates = report.riders[0].contestHistory;
      counts.candidates += candidates.length;
      counts.held += held.length;
      for (const match of matched) counts[match.status]++;
      queue.push({
        name,
        slug,
        sport,
        sourceUrl: `https://www.xgames.com/athletes/${xgames}/`,
        candidates,
        held,
        matched,
      });
    } catch (error) {
      failures.push({ slug, error: error.message });
    }
  }
  if (failures.length || !linkedXGames) process.exitCode = 1;
  return {
    checkedAt: new Date().toISOString(),
    status: failures.length || !linkedXGames ? 'incomplete' : 'unreviewed',
    total,
    noResults,
    linkedXGames,
    counts,
    failures,
    riders: queue,
  };
}
module.exports = { parseXGames, reconcile, sourcePlan };
if (require.main === module) {
  const arg = process.argv[2];
  (arg === '--dot'
    ? dotReview()
    : arg === '--audit'
      ? audit()
      : research(JSON.parse(fs.readFileSync(arg, 'utf8').replace(/^\uFEFF/, '')))
  )
    .then((data) => console.log(JSON.stringify(data, null, 2)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
