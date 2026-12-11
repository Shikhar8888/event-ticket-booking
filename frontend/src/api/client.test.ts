import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApi } from './client';

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  });

describe('API client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let token: string | null;
  const onUnauthorized = vi.fn();
  const api = createApi({ baseUrl: 'http://api.test', getToken: () => token, onUnauthorized, fetch: fetchMock });

  beforeEach(() => {
    fetchMock.mockReset();
    onUnauthorized.mockReset();
    token = 'abc.def.ghi';
  });

  const lastCall = () => {
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    return { url: String(url), init: init!, headers: new Headers(init!.headers) };
  };

  it('sends the bearer token on authenticated requests', async () => {
    fetchMock.mockResolvedValue(json(200, []));

    await api.listEvents();

    expect(lastCall().url).toBe('http://api.test/api/events');
    expect(lastCall().headers.get('Authorization')).toBe('Bearer abc.def.ghi');
  });

  it('posts JSON bodies', async () => {
    fetchMock.mockResolvedValue(json(201, { id: 9 }));

    const result = await api.bookEvent(7, 2);

    expect(result).toEqual({ id: 9 });
    expect(lastCall().url).toBe('http://api.test/api/events/7/book');
    expect(lastCall().init.method).toBe('POST');
    expect(lastCall().headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(lastCall().init.body))).toEqual({ tickets: 2 });
  });

  it('builds the search query string and skips empty filters', async () => {
    fetchMock.mockResolvedValue(json(200, []));

    await api.searchEvents({ q: ' rock ', category: 'concert', venue: '', minPrice: '10', maxPrice: undefined });

    expect(lastCall().url).toBe('http://api.test/api/events/search?q=rock&category=concert&minPrice=10');
  });

  it('maps every endpoint to the right method and path', async () => {
    fetchMock.mockImplementation(async () => json(200, {}));
    const input = {
      code: 'A',
      name: 'B',
      description: '',
      venue: 'C',
      category: 'concert' as const,
      startsAt: '2030-01-01T00:00:00.000Z',
      ticketPrice: 1,
      seatsAvailable: 1,
    };

    const calls: [Promise<unknown>, string, string][] = [
      [api.register({ name: 'n', email: 'e@x.io', password: 'p' }), 'POST', '/api/auth/register'],
      [api.login({ email: 'e@x.io', password: 'p' }), 'POST', '/api/auth/login'],
      [api.createEvent(input), 'POST', '/api/events'],
      [api.updateEvent(3, input), 'PUT', '/api/events/3'],
      [api.addSeats(3, 50), 'POST', '/api/events/3/add-seats'],
      [api.myBookings(), 'GET', '/api/bookings/me'],
      [api.cancelBooking(4), 'POST', '/api/bookings/4/cancel'],
    ];
    for (const [promise, method, path] of calls) {
      await promise;
      const call = fetchMock.mock.calls.find(([, init]) => init?.method === method && String(fetchMock.mock.calls.at(0)) !== '');
      expect(call).toBeDefined();
      expect(fetchMock.mock.calls.some(([url, init]) => String(url) === `http://api.test${path}` && init?.method === method)).toBe(true);
    }
  });

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValue(json(204, undefined));

    await expect(api.deleteEvent(3)).resolves.toBeUndefined();
    expect(lastCall().init.method).toBe('DELETE');
  });

  it('throws an ApiError carrying the server’s message and status', async () => {
    fetchMock.mockResolvedValue(json(400, { error: { code: 'VALIDATION_ERROR', message: 'Only 3 seats available' } }));

    const error = await api.bookEvent(1, 5).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Only 3 seats available' });
  });

  it('reports network failures in plain language', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(api.listEvents()).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/reach the server/i) });
  });

  it('signals an expired session when an authenticated request gets 401', async () => {
    fetchMock.mockResolvedValue(json(401, { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } }));

    await expect(api.myBookings()).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not treat a failed login as an expired session', async () => {
    token = null;
    fetchMock.mockResolvedValue(json(401, { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }));

    await expect(api.login({ email: 'a@b.co', password: 'x' })).rejects.toThrow('Invalid email or password');
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(lastCall().headers.has('Authorization')).toBe(false);
  });
});
