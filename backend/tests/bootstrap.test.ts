import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import { runInTransaction } from '../src/db/database';
import { UserRepository } from '../src/repositories/userRepository';
import { ensureAdmin } from '../src/services/adminBootstrap';
import { MutableClock } from '../src/clock';
import { TEST_NOW, buildTestApp, registerUser } from './helpers';

describe('loadConfig', () => {
  it('uses sensible defaults for local development', () => {
    const config = loadConfig({});

    expect(config).toMatchObject({
      port: 4000,
      databasePath: './data/event-booking.db',
      jwtExpiresIn: '7d',
      corsOrigin: 'http://localhost:5173',
    });
    expect(config.jwtSecret.length).toBeGreaterThan(0);
    expect(config.admin).toBeUndefined();
  });

  it('reads values from the environment', () => {
    const config = loadConfig({
      PORT: '8080',
      DATABASE_PATH: '/tmp/x.db',
      JWT_SECRET: 's3cret',
      JWT_EXPIRES_IN: '1h',
      CORS_ORIGIN: 'https://example.com',
      ADMIN_EMAIL: 'Boss@Example.com',
      ADMIN_PASSWORD: 'supersecret',
    });

    expect(config).toMatchObject({
      port: 8080,
      databasePath: '/tmp/x.db',
      jwtSecret: 's3cret',
      jwtExpiresIn: '1h',
      corsOrigin: 'https://example.com',
      admin: { email: 'boss@example.com', password: 'supersecret' },
    });
  });

  it('refuses to start in production without a JWT secret', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'eighty' })).toThrow(/PORT/);
  });
});

describe('ensureAdmin', () => {
  const clock = new MutableClock(TEST_NOW);

  it('creates an admin account that can log in', async () => {
    const ctx = buildTestApp();
    await ensureAdmin(new UserRepository(ctx.db), clock, { email: 'admin@example.com', password: 'Admin@12345' });

    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin@12345' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('admin');
  });

  it('promotes an existing user without changing their password', async () => {
    const ctx = buildTestApp();
    const { user, password } = await registerUser(ctx.app);

    await ensureAdmin(new UserRepository(ctx.db), clock, { email: user.email, password: 'ignored-password' });
    const res = await request(ctx.app).post('/api/auth/login').send({ email: user.email, password });

    expect(res.body.user.role).toBe('admin');
  });

  it('is idempotent', async () => {
    const ctx = buildTestApp();
    const users = new UserRepository(ctx.db);
    await ensureAdmin(users, clock, { email: 'admin@example.com', password: 'Admin@12345' });
    await ensureAdmin(users, clock, { email: 'admin@example.com', password: 'Admin@12345' });

    const { count } = ctx.db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    expect(count).toBe(1);
  });
});

describe('runInTransaction', () => {
  it('rolls back every write when the work throws', () => {
    const { db } = buildTestApp();
    const insert = () =>
      db
        .prepare("INSERT INTO users (name, email, password_hash, created_at) VALUES ('X', 'x@example.com', 'h', 'now')")
        .run();

    expect(() =>
      runInTransaction(db, () => {
        insert();
        throw new Error('boom');
      }),
    ).toThrow('boom');
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    expect(count).toBe(0);
  });
});

describe('error handling', () => {
  it('reports malformed JSON as a 400 validation error', async () => {
    const { app } = buildTestApp();

    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/valid JSON/i);
  });

  it('answers the health check', async () => {
    const { app } = buildTestApp();

    const res = await request(app).get('/api/health');

    expect(res.body).toEqual({ status: 'ok' });
  });
});
