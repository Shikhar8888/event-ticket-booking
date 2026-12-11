/**
 * Fills the database with demo accounts and upcoming events.
 * Safe to run repeatedly: existing users and event codes are left untouched.
 *
 *   npm run seed
 */
import bcrypt from 'bcryptjs';
import { existsSync } from 'node:fs';
import { SystemClock } from '../clock';
import { loadConfig } from '../config';
import { createDatabase } from '../db/database';
import { EventRepository, type EventFields } from '../repositories/eventRepository';
import { UserRepository } from '../repositories/userRepository';
import { ensureAdmin } from '../services/adminBootstrap';

const DAY = 24 * 60 * 60 * 1000;

/** A date `days` from now at the given UTC hour, so seeded events are always upcoming. */
function inDays(days: number, hourUtc: number): string {
  const date = new Date(Date.now() + days * DAY);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

const EVENTS: EventFields[] = [
  {
    code: 'NEON-NIGHTS',
    name: 'Neon Nights Live',
    description: 'A synth-pop night with a full light show and three supporting acts.',
    venue: 'Harbour Arena',
    category: 'concert',
    startsAt: inDays(6, 19),
    ticketPrice: 59.0,
    seatsAvailable: 240,
  },
  {
    code: 'DEVCONF-26',
    name: 'DevConf: Building for Scale',
    description: 'Two tracks of talks on distributed systems, testing and developer experience.',
    venue: 'City Convention Centre',
    category: 'conference',
    startsAt: inDays(12, 9),
    ticketPrice: 199.0,
    seatsAvailable: 400,
  },
  {
    code: 'DERBY-FINAL',
    name: 'City Derby Final',
    description: 'The season decider between the two city rivals.',
    venue: 'National Stadium',
    category: 'sports',
    startsAt: inDays(9, 15),
    ticketPrice: 45.5,
    seatsAvailable: 1200,
  },
  {
    code: 'HAMLET-RT',
    name: 'Hamlet',
    description: 'A modern staging of Shakespeare’s tragedy by the Riverside Company.',
    venue: 'Riverside Theatre',
    category: 'theatre',
    startsAt: inDays(4, 18),
    ticketPrice: 35.0,
    seatsAvailable: 6,
  },
  {
    code: 'LAUGH-LOUNGE',
    name: 'Laugh Lounge Stand-up',
    description: 'Five comedians, one microphone, no rules.',
    venue: 'The Basement Club',
    category: 'comedy',
    startsAt: inDays(3, 20),
    ticketPrice: 18.0,
    seatsAvailable: 0,
  },
  {
    code: 'SUMMER-FEST',
    name: 'Summer Sound Festival',
    description: 'Three stages and forty artists over one long weekend.',
    venue: 'Riverside Park',
    category: 'festival',
    startsAt: inDays(30, 12),
    ticketPrice: 120.0,
    seatsAvailable: 5000,
  },
  {
    code: 'JAZZ-GARDEN',
    name: 'Jazz in the Garden',
    description: 'An open-air evening of jazz standards. Bring a blanket.',
    venue: 'Botanic Gardens',
    category: 'concert',
    startsAt: inDays(15, 18),
    ticketPrice: 25.0,
    seatsAvailable: 150,
  },
  {
    code: 'AI-SUMMIT',
    name: 'Applied AI Summit',
    description: 'Practitioners share what worked (and what did not) when shipping AI features.',
    venue: 'Tech Hub Auditorium',
    category: 'conference',
    startsAt: inDays(21, 10),
    ticketPrice: 0,
    seatsAvailable: 300,
  },
];

async function main(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = loadConfig();
  const db = createDatabase(config.databasePath);
  const clock = new SystemClock();
  const users = new UserRepository(db);
  const events = new EventRepository(db);

  const admin = config.admin ?? { email: 'admin@example.com', password: 'Admin@12345' };
  await ensureAdmin(users, clock, admin);

  const demo = { email: 'demo@example.com', password: 'Demo@12345' };
  if (!users.findByEmail(demo.email)) {
    users.create({
      name: 'Demo User',
      email: demo.email,
      passwordHash: await bcrypt.hash(demo.password, 10),
      role: 'user',
      createdAt: clock.now().toISOString(),
    });
  }

  let created = 0;
  for (const event of EVENTS) {
    if (!events.findByCode(event.code)) {
      events.create(event, clock.now().toISOString());
      created += 1;
    }
  }

  console.log(`Seeded ${created} new event(s) into ${config.databasePath}`);
  console.log(`Admin login: ${admin.email} / ${admin.password}`);
  console.log(`User login:  ${demo.email} / ${demo.password}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
