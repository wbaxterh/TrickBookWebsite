const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compareEvent } = require('./event-match.cjs');
const { parseXGames, reconcile, sourcePlan } = require('../rider-careers.cjs');
const profile = { canonicalName: 'Sample Rider', primarySport: 'skateboarding' };
const source = 'https://www.xgames.com/athletes/sample-rider/';
test('sponsor and year variants match, but a different rank requires review', () => {
  const rider = {
    primarySport: 'snowboarding',
    contestHistory: [
      {
        contest: "X Games Aspen 2024 Women's Snowboard Knuckle Huck",
        year: 2024,
        placementNumber: 6,
      },
    ],
  };
  const row = {
    contest: "X Games Aspen: Thayers Women's Snowboard Knuckle Huck",
    year: 2024,
    placementNumber: 6,
  };
  assert.equal(compareEvent(rider, row).status, 'duplicate');
  assert.equal(compareEvent(rider, { ...row, placementNumber: 2 }).status, 'conflict');
});
test('hold partial matches and keep qualifiers, stops, divisions and best trick separate', () => {
  const row = {
    contest: "X Games Austin: Men's Skateboard Street",
    year: 2014,
    placementNumber: 3,
  };
  const check = (contest) =>
    compareEvent(
      { ...profile, contestHistory: [{ contest, year: 2014, placementNumber: 3 }] },
      row,
    );
  assert.equal(check('X Games Austin Street Finals').status, 'possibleMatch');
  for (const label of [
    'Austin Mens Street Qualifiers',
    'Austin Mens Street Best Trick',
    'Austin Womens Street',
    'Oslo Mens Street',
  ])
    assert.equal(check(`X Games ${label}`), null);
  assert.equal(
    compareEvent(
      { ...profile, notableResults: [{ event: row.contest, year: 2014, placement: 'Bronze' }] },
      row,
    ).status,
    'possibleMatch',
  );
});
test('separates summer skating from Winter X Games for a two-sport athlete', () => {
  const { results, held } = parseXGames(
    {
      ...page,
      rows: [
        ['1st Winter X Games Aspen 2013', "Men's Snowboard SuperPipe"],
        ['11th X Games Aspen 2017', "Men's SBD SuperPipe"],
        ['1st X Games Los Angeles 2011', "Men's Skateboard Vert"],
      ],
    },
    { ...profile, primarySport: 'snowboarding' },
    source,
  );
  assert.deepEqual(
    results.map((row) => row.placementNumber),
    [1, 11],
  );
  assert.equal(held.length, 1);
});
test('only one linked athlete page can seed an unclaimed editorial profile', () => {
  const rider = {
    ...profile,
    profileType: 'editorial',
    claimStatus: 'unclaimed',
    sourceEvidence: [{ url: source }],
  };
  assert.equal(sourcePlan(rider).xgames, 'sample-rider');
  assert.equal(sourcePlan({ ...rider, claimStatus: 'claimed' }).xgames, undefined);
  rider.sourceEvidence.push({ url: source.replace('sample', 'other') });
  assert.equal(sourcePlan(rider).xgames, undefined);
});
const page = {
  name: 'Sample\nRider',
  title: 'Sample Rider X Games Results',
  rows: [
    ['1st X Games California 2023', "Men's Skateboard Street"],
    ['1st X Games California 2023', "Men's Skateboard Street Best Trick"],
    ['1st X Games California 2023', 'BMX Street'],
    ['1st X Games California 2023', 'Street'],
    ['DNS X Games California 2023', 'Skateboard Street'],
    ['99th X Games Aspen 2019', 'Skateboard Street'],
  ],
};
test('wrong rider, ambiguous sports and non-results never become placements', () => {
  assert.throws(() => parseXGames({ ...page, name: 'Different Rider' }, profile, source));
  assert.throws(() => parseXGames({ ...page, rows: [] }, profile, source));
  const { held, results } = parseXGames(page, profile, source);
  assert.equal(held.length, 4);
  assert.equal(results.length, 2);
});
test('two events at one stop survive, replay is empty and conflicting ranks stop review', () => {
  const { results } = parseXGames(page, profile, source);
  const contestHistory = reconcile(profile, [...results, ...results]);
  assert.equal(contestHistory.length, 2);
  assert.deepEqual(reconcile({ ...profile, contestHistory }, results), []);
  assert.throws(
    () => reconcile({ ...profile, contestHistory }, [{ ...results[0], placementNumber: 2 }]),
    /Conflicting placement/,
  );
});
