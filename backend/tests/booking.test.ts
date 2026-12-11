import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { TEST_NOW, auth, buildTestApp, createEvent, registerAdmin, registerUser, type TestContext } from './helpers';

describe('Booking tickets', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = buildTestApp();
    adminToken = (await registerAdmin(ctx)).token;
    userToken = (await registerUser(ctx.app)).token;
  });

  const book = (eventId: number | string, body: unknown, token = userToken) =>
    request(ctx.app).post(`/api/events/${eventId}/book`).set(auth(token)).send(body as object);

  const seatsOf = async (eventId: number) =>
    (await request(ctx.app).get(`/api/events/${eventId}`).set(auth(adminToken))).body.seatsAvailable as number;

  describe('POST /api/events/:id/book', () => {
    it('books tickets and decreases seats available by that amount', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10, ticketPrice: 25 });

      const res = await book(event.id, { tickets: 2 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(Number),
        eventId: event.id,
        tickets: 2,
        unitPrice: 25,
        totalPrice: 50,
        status: 'confirmed',
        bookedAt: TEST_NOW.toISOString(),
        cancelledAt: null,
      });
      expect(await seatsOf(event.id)).toBe(8);
    });

    it('records the booking against the logged-in user', async () => {
      const { token, user } = await registerUser(ctx.app);
      const event = await createEvent(ctx.app, adminToken);

      const res = await book(event.id, { tickets: 1 }, token);

      expect(res.body.userId).toBe(user.id);
    });

    it('stores the booking in the database', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const res = await book(event.id, { tickets: 3 });

      const row = ctx.db.prepare('SELECT tickets, status FROM bookings WHERE id = ?').get(res.body.id);
      expect(row).toEqual({ tickets: 3, status: 'confirmed' });
    });

    it('computes the total price without floating-point error', async () => {
      const event = await createEvent(ctx.app, adminToken, { ticketPrice: 0.1 });

      const res = await book(event.id, { tickets: 3 });

      expect(res.body.totalPrice).toBe(0.3);
    });

    it('allows booking every remaining seat', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 4 });

      const res = await book(event.id, { tickets: 4 });

      expect(res.status).toBe(201);
      expect(await seatsOf(event.id)).toBe(0);
    });

    it.each([
      ['zero', { tickets: 0 }],
      ['negative', { tickets: -1 }],
      ['fractional', { tickets: 1.5 }],
      ['a numeric string', { tickets: '2' }],
      ['null', { tickets: null }],
      ['missing', {}],
    ])('rejects %s tickets with 400 and leaves seats unchanged', async (_label, body) => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });

      const res = await book(event.id, body);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/whole number of at least 1/i);
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('rejects more tickets than seats available with a clear error and leaves seats unchanged', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 3 });

      const res = await book(event.id, { tickets: 4 });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/only 3 seats available/i);
      expect(await seatsOf(event.id)).toBe(3);
    });

    it('rejects booking a sold-out event', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 1 });
      await book(event.id, { tickets: 1 });

      const res = await book(event.id, { tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/sold out/i);
    });

    it.each([
      ['has already started', '2030-01-03T00:00:00.000Z'],
      ['is starting right now', '2030-01-02T19:30:00.000Z'],
    ])('rejects booking an event that %s', async (_label, now) => {
      const event = await createEvent(ctx.app, adminToken, { startsAt: '2030-01-02T19:30:00.000Z', seatsAvailable: 5 });
      ctx.clock.set(new Date(now));

      const res = await book(event.id, { tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/already started/i);
      expect(await seatsOf(event.id)).toBe(5);
    });

    it('returns 404 for an unknown event', async () => {
      const res = await book(9999, { tickets: 1 });

      expect(res.status).toBe(404);
    });

    it('requires authentication', async () => {
      const event = await createEvent(ctx.app, adminToken);

      const res = await request(ctx.app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    const addSeats = (eventId: number | string, body: unknown, token = adminToken) =>
      request(ctx.app).post(`/api/events/${eventId}/add-seats`).set(auth(token)).send(body as object);

    it('lets an admin add seats and returns the updated event', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });

      const res = await addSeats(event.id, { seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: event.id, seatsAvailable: 60 });
    });

    it('makes a sold-out event bookable again', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 1 });
      await book(event.id, { tickets: 1 });

      await addSeats(event.id, { seats: 2 });
      const res = await book(event.id, { tickets: 2 });

      expect(res.status).toBe(201);
    });

    it('forbids regular users with 403', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });

      const res = await addSeats(event.id, { seats: 5 }, userToken);

      expect(res.status).toBe(403);
      expect(await seatsOf(event.id)).toBe(10);
    });

    it.each([[{ seats: 0 }], [{ seats: -5 }], [{ seats: 2.5 }], [{ seats: '10' }], [{}]])(
      'rejects invalid payload %o with 400',
      async (body) => {
        const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });

        const res = await addSeats(event.id, body);

        expect(res.status).toBe(400);
        expect(res.body.error.message).toMatch(/seats/i);
        expect(await seatsOf(event.id)).toBe(10);
      },
    );

    it('returns 404 for an unknown event', async () => {
      const res = await addSeats(9999, { seats: 5 });

      expect(res.status).toBe(404);
    });
  });
});
