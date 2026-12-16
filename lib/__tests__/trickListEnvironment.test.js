import axios from 'axios';

jest.mock('axios');

test('saving a catalog result preserves the selected sport even for identical names', async () => {
  const { getSortedTricksData } = require('../apiTrickipedia');
  const { addTrickFromTrickipedia } = require('../apiTrickLists');
  axios.get.mockResolvedValueOnce({
    data: [
      { _id: 'skate', name: 'Ollie', category: 'Skateboarding' },
      { _id: 'snow', name: 'Ollie', category: 'Snowboarding' },
    ],
  });
  axios.put.mockResolvedValueOnce({ data: {} });
  const [selected] = await getSortedTricksData('Snowboarding');
  await addTrickFromTrickipedia('goals', selected, 'token');
  expect(axios.put).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/listing$/),
    expect.objectContaining({ trickipediaId: 'snow', list_id: 'goals' }),
    expect.any(Object),
  );
});

test('private list reads and trick updates use the same staging origin as sign-in', async () => {
  jest.clearAllMocks();
  jest.resetModules();
  jest.doMock('axios', () => axios);
  const previous = process.env.NEXT_PUBLIC_BASE_URL;
  process.env.NEXT_PUBLIC_BASE_URL = 'https://example.org/staging';
  try {
    const { getUserTrickLists, createTrickList, updateTrickStatus } = require('../apiTrickLists');
    axios.get.mockResolvedValue({ data: [] });
    axios.post.mockResolvedValue({ data: {} });
    axios.put.mockResolvedValue({ data: {} });
    await getUserTrickLists('rider', 'token');
    await createTrickList('Goals', 'rider', 'token');
    await updateTrickStatus('trick', 'Completed', 'token');
    expect(axios.get.mock.calls[0][0]).toBe('https://example.org/staging/api/listings');
    expect(axios.post.mock.calls[0][0]).toBe('https://example.org/staging/api/listings');
    expect(axios.put.mock.calls[0][0]).toBe('https://example.org/staging/api/listing/update');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_BASE_URL;
    else process.env.NEXT_PUBLIC_BASE_URL = previous;
  }
});
