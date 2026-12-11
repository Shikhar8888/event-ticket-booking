import type { Booking, EventItem } from '../api/types';

/** Largest number of tickets the UI offers in a single booking. */
export const MAX_TICKETS_PER_BOOKING = 10;

/** Mirrors the backend rule: an event counts as started from its start time. */
export function hasStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

export type BookingBlockReason = 'started' | 'sold-out';

/** Why an event can't be booked right now, or null if it can. "Started" wins over "sold out". */
export function bookingBlockReason(event: EventItem, now: Date): BookingBlockReason | null {
  if (hasStarted(event.startsAt, now)) return 'started';
  if (event.seatsAvailable <= 0) return 'sold-out';
  return null;
}

/** A booking can be cancelled while it is confirmed and its event hasn't started. */
export function canCancel(booking: Booking, now: Date): boolean {
  return booking.status === 'confirmed' && !hasStarted(booking.event.startsAt, now);
}

export function maxTicketsFor(event: EventItem): number {
  return Math.max(0, Math.min(event.seatsAvailable, MAX_TICKETS_PER_BOOKING));
}

const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function formatPrice(amount: number): string {
  return amount === 0 ? 'Free' : priceFormat.format(amount);
}

/** e.g. "Wed, 2 Jan 2030 · 7:30 pm" in the viewer's (or the given) time zone. */
export function formatEventDate(iso: string, timeZone?: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  const hour24 = Number(parts.hour);
  const time = `${hour24 % 12 || 12}:${parts.minute} ${hour24 < 12 ? 'am' : 'pm'}`;
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year} · ${time}`;
}

/** Day and short month for the ticket-stub date block, e.g. { day: '2', month: 'JAN' }. */
export function dateBadge(iso: string): { day: string; month: string; weekday: string } {
  const date = new Date(iso);
  return {
    day: String(date.getDate()),
    month: date.toLocaleString('en-GB', { month: 'short' }).toUpperCase(),
    weekday: date.toLocaleString('en-GB', { weekday: 'short' }),
  };
}
