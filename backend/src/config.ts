export interface AppConfig {
  port: number;
  databasePath: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
  /** Built frontend to serve (STATIC_DIR); unset in development, where Vite serves it. */
  staticDir?: string;
  /** When set, this admin account is created (or promoted) on start-up. */
  admin?: { email: string; password: string };
}

const DEV_JWT_SECRET = 'dev-only-secret-change-me';

/** Reads configuration from environment variables, falling back to local-development defaults. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number between 1 and 65535 (got "${env.PORT}")`);
  }

  if (!env.JWT_SECRET && env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }

  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;

  return {
    port,
    databasePath: env.DATABASE_PATH || './data/event-booking.db',
    jwtSecret: env.JWT_SECRET || DEV_JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
    corsOrigin: env.CORS_ORIGIN || 'http://localhost:5173',
    staticDir: env.STATIC_DIR || undefined,
    admin: adminEmail && adminPassword ? { email: adminEmail, password: adminPassword } : undefined,
  };
}
