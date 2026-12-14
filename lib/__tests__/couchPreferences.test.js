import { mixCouchSports, normalizeCouchSports } from '../couchPreferences';

test('normalizes saved sports without treating all as a preference', () => {
  const options = ['all', 'surf', 'bmx'].map((value) => ({ value }));
  expect(normalizeCouchSports(['Surfing', 'surf', 'bmx', 'all', null, 'unknown'], options)).toEqual(
    ['surf', 'bmx'],
  );
  expect(normalizeCouchSports(undefined, options)).toEqual([]);
});

test('interleaves matching sports, rejects wrong categories and dedupes crossover videos', () => {
  const clip = (_id, ...sportTypes) => ({ _id, sportTypes });
  const crossover = clip('both', 'surf', 'bmx');
  const result = mixCouchSports(
    ['surf', 'bmx'],
    [
      [clip('surf1', 'surf'), crossover, clip('not-surf', 'skiing'), clip('surf2', 'surf')],
      [crossover, clip('bmx2', 'bmx')],
    ],
    3,
  );
  expect(result.map(({ _id }) => _id)).toEqual(['surf1', 'both', 'bmx2']);
  expect(mixCouchSports(['surf'], [[]])).toEqual([]);
  expect(mixCouchSports(['surf'], [[clip('not-surf', 'bmx')]])).toEqual([]);
});
