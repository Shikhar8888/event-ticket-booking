import { existsSync } from 'node:fs';
import { createApp } from './app';
import { SystemClock } from './clock';
import { loadConfig } from './config';
import { createDatabase } from './db/database';
import { UserRepository } from './repositories/userRepository';
import { ensureAdmin } from './services/adminBootstrap';

/** Entry point: loads .env (if present), opens the database and starts listening. */
async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = loadConfig();
  const db = createDatabase(config.databasePath);
  const clock = new SystemClock();

  if (config.admin) await ensureAdmin(new UserRepository(db), clock, config.admin);

  const app = createApp({
    db,
    clock,
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    corsOrigin: config.corsOrigin,
    staticDir: config.staticDir,
  });
  app.listen(config.port, () => {
    console.log(`Event booking API listening on http://localhost:${config.port}`);
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
