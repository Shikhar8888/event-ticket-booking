import cors from 'cors';
import express, { type Express } from 'express';
import { join, resolve } from 'node:path';
import { SystemClock, type Clock } from './clock';
import { runInTransaction, type Database } from './db/database';
import { authenticate } from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { BookingRepository } from './repositories/bookingRepository';
import { EventRepository } from './repositories/eventRepository';
import { UserRepository } from './repositories/userRepository';
import { authRoutes } from './routes/authRoutes';
import { bookingRoutes } from './routes/bookingRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';

export interface AppDependencies {
  db: Database;
  jwtSecret: string;
  jwtExpiresIn?: string;
  clock?: Clock;
  corsOrigin?: string;
  /** Folder holding the built frontend; when set, it is served by this app (single-service deployment). */
  staticDir?: string;
}

/**
 * Composition root: wires repositories, services and routers together.
 * Everything is injected so tests can supply an in-memory database and a fixed clock.
 */
export function createApp({ db, jwtSecret, jwtExpiresIn, clock = new SystemClock(), corsOrigin, staticDir }: AppDependencies): Express {
  const users = new UserRepository(db);
  const events = new EventRepository(db);
  const auth = new AuthService(users, clock, { jwtSecret, jwtExpiresIn });
  const bookings = new BookingRepository(db);
  const eventService = new EventService(events, clock);
  const bookingService = new BookingService(bookings, events, clock, (work) => runInTransaction(db, work));

  const app = express();
  app.use(cors(corsOrigin ? { origin: corsOrigin.split(',').map((o) => o.trim()) } : undefined));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(auth));
  app.use('/api/events', authenticate(auth), eventRoutes(eventService, bookingService));
  app.use('/api/bookings', authenticate(auth), bookingRoutes(bookingService));

  if (staticDir) {
    const siteRoot = resolve(staticDir); // sendFile needs an absolute path; STATIC_DIR is usually relative
    app.use(express.static(siteRoot));
    // Client-side routes (e.g. /bookings) are handled by the React app; unknown /api paths still 404 as JSON.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/')) return next();
      res.sendFile(join(siteRoot, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
