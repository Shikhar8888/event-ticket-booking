import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { auth, buildTestApp, createEvent, registerAdmin, registerUser, type TestContext } from './helpers';

describe('GET /api/events/search', () => {
  let ctx: TestContext;
  let userToken: string;

  const search = async (query: Record<string, string>) => {
    const res = await request(ctx.app).get('/api/events/search').query(query).set(auth(userToken));
    return { res, names: (res.body as { name: string }[]).map?.((e) => e.name) };
  };

  beforeEach(async () => {
    ctx = buildTestApp();
    const admin = (await registerAdmin(ctx)).token;
    userToken = (await registerUser(ctx.app)).token;

    await createEvent(ctx.app, admin, {
      name: 'Summer Rock Festival',
      venue: 'Riverside Park',
      category: 'concert',
      startsAt: '2030-06-15T18:00:00.000Z',
      ticketPrice: 80,
    });
    await createEvent(ctx.app, admin, {
      name: 'Tech Summit',
      venue: 'Convention Centre',
      category: 'conference',
      startsAt: '2030-03-10T09:00:00.000Z',
      ticketPrice: 250,
      description: 'Talks about rock-solid software',
    });
    await createEvent(ctx.app, admin, {
      name: 'City Derby',
      venue: 'National Stadium',
      category: 'sports',
      startsAt: '2030-02-01T15:00:00.000Z',
      ticketPrice: 35.5,
    });
    await createEvent(ctx.app, admin, {
      name: 'Hamlet',
      venue: 'Riverside Theatre',
      category: 'theatre',
      startsAt: '2030-01-05T19:30:00.000Z',
      ticketPrice: 0,
    });
  });

  it('requires authentication', async () => {
    const res = await request(ctx.app).get('/api/events/search');

    expect(res.status).toBe(401);
  });

  it('returns all upcoming events, soonest first, when no filters are given', async () => {
    const { res, names } = await search({});

    expect(res.status).toBe(200);
    expect(names).toEqual(['Hamlet', 'City Derby', 'Tech Summit', 'Summer Rock Festival']);
  });

  it('filters by partial, case-insensitive name', async () => {
    const { names } = await search({ name: 'rock' });

    expect(names).toEqual(['Summer Rock Festival']);
  });

  it('filters by partial venue', async () => {
    const { names } = await search({ venue: 'riverside' });

    expect(names).toEqual(['Hamlet', 'Summer Rock Festival']);
  });

  it('filters by category', async () => {
    const { names } = await search({ category: 'Sports' });

    expect(names).toEqual(['City Derby']);
  });

  it('matches free text "q" against name, venue, code and description', async () => {
    const { names } = await search({ q: 'rock' });

    expect(names).toEqual(['Tech Summit', 'Summer Rock Festival']);
  });

  it('treats LIKE wildcards in the search text literally', async () => {
    const { names } = await search({ name: '%' });

    expect(names).toEqual([]);
  });

  it('filters by date range (inclusive)', async () => {
    const { names } = await search({ from: '2030-02-01T15:00:00.000Z', to: '2030-03-10T09:00:00.000Z' });

    expect(names).toEqual(['City Derby', 'Tech Summit']);
  });

  it('treats a date-only "to" as the end of that day', async () => {
    const { names } = await search({ from: '2030-03-10', to: '2030-03-10' });

    expect(names).toEqual(['Tech Summit']);
  });

  it('filters by price range (inclusive)', async () => {
    const { names } = await search({ minPrice: '35.5', maxPrice: '80' });

    expect(names).toEqual(['City Derby', 'Summer Rock Festival']);
  });

  it('combines filters', async () => {
    const { names } = await search({ venue: 'riverside', maxPrice: '10' });

    expect(names).toEqual(['Hamlet']);
  });

  it('never returns events that have already started', async () => {
    ctx.clock.set(new Date('2030-02-15T00:00:00.000Z'));
    const { names } = await search({ from: '2030-01-01' });

    expect(names).toEqual(['Tech Summit', 'Summer Rock Festival']);
  });

  it.each([
    [{ from: 'yesterday' }, /from/i],
    [{ to: '2030-13-45' }, /to/i],
    [{ minPrice: 'cheap' }, /minPrice/i],
    [{ maxPrice: '-1' }, /maxPrice/i],
    [{ minPrice: '100', maxPrice: '10' }, /minPrice.*maxPrice/i],
    [{ from: '2030-05-01', to: '2030-04-01' }, /from.*to/i],
    [{ category: 'opera-on-ice' }, /category/i],
  ])('rejects invalid filter %o with 400', async (query, message) => {
    const { res } = await search(query as Record<string, string>);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(message);
  });
});
