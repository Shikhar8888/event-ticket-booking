import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { auth, buildTestApp, createEvent, registerAdmin, registerUser, type TestContext } from './helpers';

describe('My bookings and cancellation', () => {
  let ctx: TestContext;
  let adminToken: string;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    ctx = buildTestApp();
    adminToken = (await registerAdmin(ctx)).token;
    alice = (await registerUser(ctx.app)).token;
    bob = (await registerUser(ctx.app)).token;
  });

  const book = async (eventId: number, tickets: number, token: string) =>
    (await request(ctx.app).post(`/api/events/${eventId}/book`).set(auth(token)).send({ tickets })).body;
  const myBookings = (token: string) => request(ctx.app).get('/api/bookings/me').set(auth(token));
  const cancel = (bookingId: number | string, token: string) =>
    request(ctx.app).post(`/api/bookings/${bookingId}/cancel`).set(auth(token));
  const seatsOf = async (eventId: number) =>
    (await request(ctx.app).get(`/api/events/${eventId}`).set(auth(adminToken))).body.seatsAvailable as number;

  describe('GET /api/bookings/me', () => {
    it('requires authentication', async () => {
      const res = await request(ctx.app).get('/api/bookings/me');

      expect(res.status).toBe(401);
    });

    it('returns an empty list for a user without bookings', async () => {
      const res = await myBookings(alice);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('returns only the logged-in user’s bookings, newest first, with event details', async () => {
      const concert = await createEvent(ctx.app, adminToken, { name: 'Concert', venue: 'Hall A' });
      const play = await createEvent(ctx.app, adminToken, { name: 'Play' });
      await book(concert.id, 2, alice);
      ctx.clock.set(new Date('2030-01-01T13:00:00.000Z'));
      await book(play.id, 1, alice);
      await book(concert.id, 5, bob);

      const res = await myBookings(alice);

      expect(res.body).toHaveLength(2);
      expect(res.body.map((b: { event: { name: string } }) => b.event.name)).toEqual(['Play', 'Concert']);
      expect(res.body[1]).toMatchObject({
        tickets: 2,
        status: 'confirmed',
        event: { id: concert.id, name: 'Concert', venue: 'Hall A', code: concert.code, startsAt: concert.startsAt },
      });
    });

    it('keeps the price paid even if the ticket price changes later', async () => {
      const event = await createEvent(ctx.app, adminToken, { ticketPrice: 30 });
      await book(event.id, 2, alice);
      await request(ctx.app).put(`/api/events/${event.id}`).set(auth(adminToken)).send({ ticketPrice: 99 });

      const res = await myBookings(alice);

      expect(res.body[0]).toMatchObject({ unitPrice: 30, totalPrice: 60 });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the booking and returns its tickets to the seats available', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });
      const booking = await book(event.id, 3, alice);
      ctx.clock.set(new Date('2030-01-01T18:00:00.000Z'));

      const res = await cancel(booking.id, alice);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: booking.id, status: 'cancelled', cancelledAt: '2030-01-01T18:00:00.000Z' });
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('keeps cancelled bookings in the user’s list', async () => {
      const event = await createEvent(ctx.app, adminToken);
      const booking = await book(event.id, 1, alice);
      await cancel(booking.id, alice);

      const res = await myBookings(alice);

      expect(res.body).toEqual([expect.objectContaining({ id: booking.id, status: 'cancelled' })]);
    });

    it('only lets the user who made the booking cancel it', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });
      const booking = await book(event.id, 3, alice);

      const byBob = await cancel(booking.id, bob);
      const byAdmin = await cancel(booking.id, adminToken);

      expect(byBob.status).toBe(403);
      expect(byBob.body.error.message).toMatch(/only the user who made this booking/i);
      expect(byAdmin.status).toBe(403);
      expect(await seatsOf(event.id)).toBe(7);
    });

    it('does not allow cancelling the same booking twice', async () => {
      const event = await createEvent(ctx.app, adminToken, { seatsAvailable: 10 });
      const booking = await book(event.id, 3, alice);
      await cancel(booking.id, alice);

      const res = await cancel(booking.id, alice);

      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/already cancelled/i);
      expect(await seatsOf(event.id)).toBe(10);
    });

    it('does not allow cancelling once the event has started', async () => {
      const event = await createEvent(ctx.app, adminToken, { startsAt: '2030-01-02T19:30:00.000Z', seatsAvailable: 10 });
      const booking = await book(event.id, 3, alice);
      ctx.clock.set(new Date('2030-01-02T19:30:00.000Z'));

      const res = await cancel(booking.id, alice);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/already started/i);
      expect(await seatsOf(event.id)).toBe(7);
    });

    it.each(['9999', 'abc'])('returns 404 for unknown booking %s', async (id) => {
      const res = await cancel(id, alice);

      expect(res.status).toBe(404);
    });

    it('requires authentication', async () => {
      const res = await request(ctx.app).post('/api/bookings/1/cancel');

      expect(res.status).toBe(401);
    });
  });

  describe('deleting an event', () => {
    it('removes its bookings too', async () => {
      const event = await createEvent(ctx.app, adminToken);
      await book(event.id, 1, alice);

      await request(ctx.app).delete(`/api/events/${event.id}`).set(auth(adminToken));

      expect((await myBookings(alice)).body).toEqual([]);
    });
  });
});
