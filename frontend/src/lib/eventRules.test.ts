import { describe, expect, it } from 'vitest';
import type { Booking, EventItem } from '../api/types';
import { bookingBlockReason, canCancel, formatEventDate, formatPrice, maxTicketsFor } from './eventRules';

const NOW = new Date('2030-01-01T12:00:00.000Z');

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  code: 'EVT-1',
  name: 'Rock Night',
  description: '',
  venue: 'Arena',
  category: 'concert',
  startsAt: '2030-01-02T19:30:00.000Z',
  ticketPrice: 49.99,
  seatsAvailable: 100,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  ...overrides,
});

const booking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 1,
  userId: 1,
  eventId: 1,
  tickets: 2,
  unitPrice: 10,
  totalPrice: 20,
  status: 'confirmed',
  bookedAt: NOW.toISOString(),
  cancelledAt: null,
  event: { id: 1, code: 'EVT-1', name: 'Rock Night', venue: 'Arena', category: 'concert', startsAt: '2030-01-02T19:30:00.000Z' },
  ...overrides,
});

describe('bookingBlockReason', () => {
  it('is null for an upcoming event with seats', () => {
    expect(bookingBlockReason(event(), NOW)).toBeNull();
  });

  it('is "sold-out" when no seats are left', () => {
    expect(bookingBlockReason(event({ seatsAvailable: 0 }), NOW)).toBe('sold-out');
  });

  it('is "started" from the start time onwards, even if seats remain', () => {
    expect(bookingBlockReason(event({ startsAt: NOW.toISOString() }), NOW)).toBe('started');
    expect(bookingBlockReason(event({ startsAt: '2029-12-31T00:00:00.000Z', seatsAvailable: 0 }), NOW)).toBe('started');
  });
});

describe('canCancel', () => {
  it('allows cancelling a confirmed booking before the event starts', () => {
    expect(canCancel(booking(), NOW)).toBe(true);
  });

  it('refuses an already cancelled booking', () => {
    expect(canCancel(booking({ status: 'cancelled' }), NOW)).toBe(false);
  });

  it('refuses once the event has started', () => {
    const started = booking({ event: { ...booking().event, startsAt: '2030-01-01T11:00:00.000Z' } });
    expect(canCancel(started, NOW)).toBe(false);
  });
});

describe('maxTicketsFor', () => {
  it('caps a single booking at 10 tickets', () => {
    expect(maxTicketsFor(event({ seatsAvailable: 500 }))).toBe(10);
  });

  it('never exceeds the seats available', () => {
    expect(maxTicketsFor(event({ seatsAvailable: 3 }))).toBe(3);
  });
});

describe('formatPrice', () => {
  it('formats amounts as rupees with two decimals', () => {
    expect(formatPrice(49.99)).toBe('₹49.99');
    expect(formatPrice(1250)).toBe('₹1,250.00');
  });

  it('shows "Free" for zero', () => {
    expect(formatPrice(0)).toBe('Free');
  });
});

describe('formatEventDate', () => {
  it('shows weekday, date and time in the given time zone', () => {
    expect(formatEventDate('2030-01-02T19:30:00.000Z', 'UTC')).toBe('Wed, 2 Jan 2030 · 7:30 pm');
  });
});
