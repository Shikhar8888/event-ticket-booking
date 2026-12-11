import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, type TestContext } from './helpers';

describe('Auth API', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = buildTestApp();
  });

  describe('POST /api/auth/register', () => {
    const valid = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'secret123' };

    it('creates a user with the "user" role and returns a token', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send(valid);

      expect(res.status).toBe(201);
      expect(res.body.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@example.com', role: 'user' });
      expect(res.body.user.id).toEqual(expect.any(Number));
      expect(typeof res.body.token).toBe('string');
    });

    it('never returns the password or its hash', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send(valid);

      expect(JSON.stringify(res.body)).not.toContain('secret123');
      expect(res.body.user).not.toHaveProperty('passwordHash');
      expect(res.body.user).not.toHaveProperty('password_hash');
    });

    it('stores a hashed password, not the plain text', async () => {
      await request(ctx.app).post('/api/auth/register').send(valid);
      const row = ctx.db.prepare('SELECT password_hash FROM users WHERE email = ?').get('ada@example.com') as {
        password_hash: string;
      };

      expect(row.password_hash).not.toBe('secret123');
      expect(row.password_hash.startsWith('$2')).toBe(true);
    });

    it('issues a token that carries the user id and role', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send(valid);
      const payload = jwt.verify(res.body.token, 'test-secret') as jwt.JwtPayload;

      expect(payload.sub).toBe(String(res.body.user.id));
      expect(payload.role).toBe('user');
    });

    it('normalises the email to lower case', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({ ...valid, email: '  Ada@Example.COM ' });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('ada@example.com');
    });

    it('rejects a duplicate email with 409', async () => {
      await request(ctx.app).post('/api/auth/register').send(valid);
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({ ...valid, email: 'ADA@example.com' });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/already registered/i);
    });

    it.each([
      ['missing name', { email: 'a@b.com', password: 'secret123' }, /name/i],
      ['blank name', { name: '   ', email: 'a@b.com', password: 'secret123' }, /name/i],
      ['invalid email', { name: 'A', email: 'not-an-email', password: 'secret123' }, /email/i],
      ['short password', { name: 'A', email: 'a@b.com', password: '123' }, /password/i],
      ['non-string password', { name: 'A', email: 'a@b.com', password: 12345678 }, /password/i],
    ])('rejects %s with 400', async (_label, body, message) => {
      const res = await request(ctx.app).post('/api/auth/register').send(body);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toMatch(message);
    });

    it('does not allow a client to register itself as an admin', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/register')
        .send({ ...valid, role: 'admin' });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(ctx.app)
        .post('/api/auth/register')
        .send({ name: 'Grace', email: 'grace@example.com', password: 'hopper123' });
    });

    it('returns a token and the user for valid credentials', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/login')
        .send({ email: 'GRACE@example.com', password: 'hopper123' });

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({ email: 'grace@example.com', role: 'user' });
      expect(typeof res.body.token).toBe('string');
    });

    it('rejects a wrong password with 401', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/login')
        .send({ email: 'grace@example.com', password: 'wrong-password' });

      expect(res.status).toBe(401);
      expect(res.body.error.message).toMatch(/invalid email or password/i);
    });

    it('rejects an unknown email with the same 401 message', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'hopper123' });

      expect(res.status).toBe(401);
      expect(res.body.error.message).toMatch(/invalid email or password/i);
    });

    it('rejects a request without credentials with 400', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({});

      expect(res.status).toBe(400);
    });
  });

  describe('unknown routes', () => {
    it('returns a JSON 404', async () => {
      const res = await request(ctx.app).get('/api/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});
