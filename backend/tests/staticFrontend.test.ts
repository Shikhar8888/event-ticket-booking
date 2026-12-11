import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative as relativePath } from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createDatabase } from '../src/db/database';

function buildSiteDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'site-'));
  writeFileSync(join(dir, 'index.html'), '<html><body>Stagepass SPA</body></html>');
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets', 'app.js'), 'console.log("hi")');
  return dir;
}

describe('serving the built frontend', () => {
  const app = createApp({ db: createDatabase(':memory:'), jwtSecret: 's', staticDir: buildSiteDir() });

  it('serves index.html at the root', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Stagepass SPA');
  });

  it('serves static assets', async () => {
    const res = await request(app).get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toContain('console.log');
  });

  it('falls back to index.html for client-side routes', async () => {
    const res = await request(app).get('/bookings');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Stagepass SPA');
  });

  it('still returns the JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBeDefined();
  });

  it('keeps API routes working', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('serving the built frontend from a relative folder', () => {
  it('resolves STATIC_DIR relative to the working directory', async () => {
    const dir = buildSiteDir();
    const relative = relativePath(process.cwd(), dir);
    const app = createApp({ db: createDatabase(':memory:'), jwtSecret: 's', staticDir: relative });
    const res = await request(app).get('/events/42');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Stagepass SPA');
  });
});
