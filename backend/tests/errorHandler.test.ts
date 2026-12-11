import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../src/middleware/errorHandler';
import { hasStarted } from '../src/services/eventTiming';

describe('errorHandler', () => {
  it('turns unexpected errors into a generic 500 without leaking details', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new Error('database password is hunter2');
    });
    app.use(errorHandler);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('hasStarted', () => {
  const now = new Date('2030-01-01T12:00:00.000Z');

  it.each([
    ['2030-01-01T11:59:59.999Z', true],
    ['2030-01-01T12:00:00.000Z', true],
    ['2030-01-01T12:00:00.001Z', false],
  ])('start %s -> %s', (startsAt, expected) => {
    expect(hasStarted(startsAt, now)).toBe(expected);
  });
});
