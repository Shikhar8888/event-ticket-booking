import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { auth, buildTestApp, createEvent, eventPayload, registerAdmin, registerUser, type TestContext } from './helpers';

describe('Events API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = buildTestApp();
    adminToken = (await registerAdmin(ctx)).token;
    userToken = (await registerUser(ctx.app)).token;
  });

  describe('authentication', () => {
    it('rejects requests without a token with 401', async () => {
      const res = await request(ctx.app).get('/api/events');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects a malformed or forged token with 401', async () => {
      const bad = await request(ctx.app).get('/api/events').set(auth('not-a-jwt'));
      const noScheme = await request(ctx.app).get('/api/events').set('Authorization', userToken);

      expect(bad.status).toBe(401);
      expect(noScheme.status).toBe(401);
    });
  });

  describe('POST /api/events', () => {
    it('lets an admin create an event with every required field', async () => {
      const payload = eventPayload({ code: 'ROCK-2030', name: 'Rock Night', category: 'concert' });
      const res = await request(ctx.app).post('/api/events').set(auth(adminToken)).send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(Number),
        code: 'ROCK-2030',
        name: 'Rock Night',
        venue: 'Main Arena',
        category: 'concert',
        startsAt: '2030-01-02T19:30:00.000Z',
        ticketPrice: 49.99,
        seatsAvailable: 100,
      });
    });

    it('accepts an optional description', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set(auth(adminToken))
        .send(eventPayload({ description: 'An evening of jazz' }));

      expect(res.body.description).toBe('An evening of jazz');
    });

    it('normalises the event code to trimmed upper case', async () => {
      const event = await createEvent(ctx.app, adminToken, { code: '  jazz-01 ' });

      expect(event.code).toBe('JAZZ-01');
    });

    it('forbids regular users with 403', async () => {
      const res = await request(ctx.app).post('/api/events').set(auth(userToken)).send(eventPayload());

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects a duplicate event code with 409 and a clear message', async () => {
      await createEvent(ctx.app, adminToken, { code: 'DUP-1' });
      const res = await request(ctx.app)
        .post('/api/events')
        .set(auth(adminToken))
        .send(eventPayload({ code: 'dup-1' }));

      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/event code "DUP-1" already exists/i);
    });

    it.each([
      ['missing code', { code: undefined }, /code/i],
      ['missing name', { name: '' }, /name/i],
      ['missing venue', { venue: undefined }, /venue/i],
      ['unknown category', { category: 'circus-of-doom' }, /category/i],
      ['invalid date', { startsAt: 'next tuesday' }, /date/i],
      ['date in the past', { startsAt: '2029-12-31T00:00:00.000Z' }, /future/i],
      ['negative price', { ticketPrice: -5 }, /price/i],
      ['price as a string', { ticketPrice: '10' }, /price/i],
      ['price with more than 2 decimals', { ticketPrice: 10.555 }, /price/i],
      ['fractional seats', { seatsAvailable: 10.5 }, /seats/i],
      ['negative seats', { seatsAvailable: -1 }, /seats/i],
    ])('rejects %s with 400', async (_label, overrides, message) => {
      const res = await request(ctx.app).post('/api/events').set(auth(adminToken)).send(eventPayload(overrides));

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(message);
    });
  });

  describe('GET /api/events', () => {
    it('lists upcoming events ordered by start time', async () => {
      await createEvent(ctx.app, adminToken, { name: 'Later', startsAt: '2030-03-01T10:00:00.000Z' });
      await createEvent(ctx.app, adminToken, { name: 'Sooner', startsAt: '2030-02-01T10:00:00.000Z' });

      const res = await request(ctx.app).get('/api/events').set(auth(userToken));

      expect(res.status).toBe(200);
      expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Sooner', 'Later']);
    });

    it('excludes events that have already started', async () => {
      await createEvent(ctx.app, adminToken, { name: 'Tomorrow', startsAt: '2030-01-02T10:00:00.000Z' });
      await createEvent(ctx.app, adminToken, { name: 'Next month', startsAt: '2030-02-01T10:00:00.000Z' });
      ctx.clock.set(new Date('2030-01-15T00:00:00.000Z'));

      const res = await request(ctx.app).get('/api/events').set(auth(userToken));

      expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Next month']);
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns a single event', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await request(ctx.app).get(`/api/events/${event.id}`).set(auth(userToken));

      expect(res.status).toBe(200);
      expect(res.body).toEqual(event);
    });

    it.each(['9999', 'abc'])('returns 404 for unknown id %s', async (id) => {
      const res = await request(ctx.app).get(`/api/events/${id}`).set(auth(userToken));

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('lets an admin update some fields and keeps the rest', async () => {
      const event = await createEvent(ctx.app, adminToken, { name: 'Old', venue: 'Old Hall' });
      const res = await request(ctx.app)
        .put(`/api/events/${event.id}`)
        .set(auth(adminToken))
        .send({ name: 'New', ticketPrice: 20 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: event.id, name: 'New', venue: 'Old Hall', ticketPrice: 20, code: event.code });
    });

    it('allows keeping the event’s own code', async () => {
      const event = await createEvent(ctx.app, adminToken, { code: 'SAME' });
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(adminToken)).send({ code: 'same' });

      expect(res.status).toBe(200);
    });

    it('rejects changing the code to one used by another event with 409', async () => {
      await createEvent(ctx.app, adminToken, { code: 'TAKEN' });
      const event = await createEvent(ctx.app, adminToken, { code: 'MINE' });
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(adminToken)).send({ code: 'TAKEN' });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/already exists/i);
    });

    it('validates updated fields', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await request(ctx.app)
        .put(`/api/events/${event.id}`)
        .set(auth(adminToken))
        .send({ category: 'nope' });

      expect(res.status).toBe(400);
    });

    it('forbids regular users with 403', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await request(ctx.app).put(`/api/events/${event.id}`).set(auth(userToken)).send({ name: 'Hacked' });

      expect(res.status).toBe(403);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await request(ctx.app).put('/api/events/9999').set(auth(adminToken)).send({ name: 'X' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('lets an admin delete an event', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(adminToken));
      const after = await request(ctx.app).get(`/api/events/${event.id}`).set(auth(adminToken));

      expect(res.status).toBe(204);
      expect(after.status).toBe(404);
    });

    it('forbids regular users with 403', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(userToken));

      expect(res.status).toBe(403);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await request(ctx.app).delete('/api/events/9999').set(auth(adminToken));

      expect(res.status).toBe(404);
    });
  });
});
