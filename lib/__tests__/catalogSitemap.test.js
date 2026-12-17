import { catalogEntries, catalogSitemap } from '../catalogSitemap';

const cursor = '012345678901234567890abc';
const page = (items, nextCursor = null) => ({
  ok: true,
  json: async () => ({ items, nextCursor }),
});

afterEach(() => jest.restoreAllMocks());

test('follows cursors, encodes international riders and emits each detail URL once', async () => {
  const rider = { slug: 'mons-røisland-snowboarding' };
  const fetcher = jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(page([rider], cursor))
    .mockResolvedValueOnce(page([rider, { slug: 'other', updatedAt: 'invalid' }, { slug: '..' }]));
  const entries = await catalogEntries('riders');
  expect(fetcher.mock.calls[1][0]).toMatch(`/sitemap/riders?after=${cursor}`);
  expect(entries).toHaveLength(3);
  expect(entries[1]).toContain('/riders/mons-r%C3%B8island-snowboarding');
  expect(entries[2]).not.toContain('lastmod');
});

test('keeps distinct spot IDs and valid paths even when names have no ASCII slug', async () => {
  const spots = [cursor, '012345678901234567890abd'].map((_id) => ({
    _id,
    name: '東京',
    state: '東京都',
  }));
  jest.spyOn(global, 'fetch').mockResolvedValue(page(spots));
  const entries = await catalogEntries('spots');
  expect(entries).toHaveLength(3);
  expect(entries[1]).toContain(`/spots/unknown/spot?id=${cursor}`);
});

test('a looping cursor never publishes or caches a partial catalog', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(page([{ slug: 'first' }], cursor));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const res = { setHeader: jest.fn(), end: jest.fn() };
  await catalogSitemap('films')({ res });
  expect(res.statusCode).toBe(503);
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  expect(res.end.mock.calls[0][0]).not.toContain('first');
});
