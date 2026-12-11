import cors from 'cors';
import express, { type Express } from 'express';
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
}

/**
 * Composition root: wires repositories, services and routers together.
 * Everything is injected so tests can supply an in-memory database and a fixed clock.
 */
export function createApp({ db, jwtSecret, jwtExpiresIn, clock = new SystemClock(), corsOrigin }: AppDependencies): Express {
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

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
