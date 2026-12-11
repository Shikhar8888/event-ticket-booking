import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { createDatabase } from '../src/db/database';
import { MutableClock } from '../src/clock';

/** Fixed "now" used by every test so date rules are deterministic. */
export const TEST_NOW = new Date('2030-01-01T12:00:00.000Z');

export interface TestContext {
  app: Express;
  clock: MutableClock;
  db: ReturnType<typeof createDatabase>;
}

/** Builds an app backed by a fresh SQLite database (one per test). */
export function buildTestApp(): TestContext {
  const db = createDatabase(':memory:');
  const clock = new MutableClock(TEST_NOW);
  const app = createApp({ db, clock, jwtSecret: 'test-secret' });
  return { app, db, clock };
}

let userCounter = 0;

/** Registers a new user and returns their token and id. */
export async function registerUser(app: Express, overrides: Partial<{ name: string; email: string; password: string }> = {}) {
  userCounter += 1;
  const body = {
    name: `User ${userCounter}`,
    email: `user${userCounter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user, password: body.password };
}

/** Registers a user, promotes them to admin and logs in again to get an admin token. */
export async function registerAdmin(ctx: TestContext) {
  const { user, password } = await registerUser(ctx.app);
  ctx.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
  const res = await request(ctx.app).post('/api/auth/login').send({ email: user.email, password });
  return { token: res.body.token as string, user: res.body.user };
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** A valid event payload, one day after TEST_NOW. Each call gets a unique code. */
let eventCounter = 0;
export function eventPayload(overrides: Record<string, unknown> = {}) {
  eventCounter += 1;
  return {
    code: `EVT-${eventCounter}`,
    name: `Event ${eventCounter}`,
    venue: 'Main Arena',
    category: 'concert',
    startsAt: '2030-01-02T19:30:00.000Z',
    ticketPrice: 49.99,
    seatsAvailable: 100,
    ...overrides,
  };
}

/** Creates an event through the API as an admin and returns the response body. */
export async function createEvent(app: Express, adminToken: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post('/api/events').set(auth(adminToken)).send(eventPayload(overrides));
  if (res.status !== 201) throw new Error(`create event failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
