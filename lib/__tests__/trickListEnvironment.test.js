import axios from 'axios';

jest.mock('axios');

test('private list reads and trick updates use the same staging origin as sign-in', async () => {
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
