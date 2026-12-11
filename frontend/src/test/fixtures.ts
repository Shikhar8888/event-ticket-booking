import { vi } from 'vitest';
import type { Api } from '../api/client';
import type { Booking, EventItem, User } from '../api/types';

const DAY = 24 * 60 * 60 * 1000;
/** ISO date `days` from the real current time (negative = in the past). */
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString();

let nextId = 1;

export function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  const id = nextId++;
  return {
    id,
    code: `EVT-${id}`,
    name: `Event ${id}`,
    description: 'A great night out',
    venue: 'Harbour Arena',
    category: 'concert',
    startsAt: daysFromNow(5),
    ticketPrice: 49.99,
    seatsAvailable: 100,
    createdAt: daysFromNow(-1),
    updatedAt: daysFromNow(-1),
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const id = nextId++;
  return {
    id,
    userId: 1,
    eventId: 1,
    tickets: 2,
    unitPrice: 25,
    totalPrice: 50,
    status: 'confirmed',
    bookedAt: daysFromNow(-1),
    cancelledAt: null,
    event: { id: 1, code: 'EVT-1', name: 'Rock Night', venue: 'Harbour Arena', category: 'concert', startsAt: daysFromNow(5) },
    ...overrides,
  };
}

export const regularUser: User = { id: 1, name: 'Ada Lovelace', email: 'ada@example.com', role: 'user', createdAt: daysFromNow(-10) };
export const adminUser: User = { id: 2, name: 'Grace Admin', email: 'admin@example.com', role: 'admin', createdAt: daysFromNow(-10) };

/** An Api whose every method is a mock that fails unless the test stubs it. */
export function fakeApi(overrides: Partial<Record<keyof Api, unknown>> = {}): Api {
  const notStubbed = (name: string) => vi.fn(() => Promise.reject(new Error(`${name} not stubbed`)));
  const methods = [
    'register', 'login', 'listEvents', 'searchEvents', 'createEvent', 'updateEvent',
    'deleteEvent', 'addSeats', 'bookEvent', 'myBookings', 'cancelBooking',
  ] as const;
  return Object.fromEntries(methods.map((m) => [m, overrides[m] ?? notStubbed(m)])) as unknown as Api;
}
