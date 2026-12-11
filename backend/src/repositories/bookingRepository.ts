import type { Database } from '../db/database';
import { fromCents, type Category } from './eventRepository';

export type BookingStatus = 'confirmed' | 'cancelled';

/** The parts of an event shown alongside a booking. */
export interface BookedEventSummary {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
}

export interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookedEventSummary;
}

export interface NewBooking {
  userId: number;
  eventId: number;
  tickets: number;
  unitPriceCents: number;
  bookedAt: string;
}

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  unit_price_cents: number;
  total_price_cents: number;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: Category;
  event_starts_at: string;
}

const SELECT_WITH_EVENT = `
  SELECT b.*, e.code AS event_code, e.name AS event_name, e.venue AS event_venue,
         e.category AS event_category, e.starts_at AS event_starts_at
  FROM bookings b JOIN events e ON e.id = b.event_id`;

const toBooking = (row: BookingRow): Booking => ({
  id: row.id,
  userId: row.user_id,
  eventId: row.event_id,
  tickets: row.tickets,
  unitPrice: fromCents(row.unit_price_cents),
  totalPrice: fromCents(row.total_price_cents),
  status: row.status,
  bookedAt: row.booked_at,
  cancelledAt: row.cancelled_at,
  event: {
    id: row.event_id,
    code: row.event_code,
    name: row.event_name,
    venue: row.event_venue,
    category: row.event_category,
    startsAt: row.event_starts_at,
  },
});

/** Data access for the `bookings` table. */
export class BookingRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): Booking | undefined {
    const row = this.db.prepare(`${SELECT_WITH_EVENT} WHERE b.id = ?`).get(id) as BookingRow | undefined;
    return row && toBooking(row);
  }

  /** A user's bookings, most recent first. */
  listByUser(userId: number): Booking[] {
    const rows = this.db
      .prepare(`${SELECT_WITH_EVENT} WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`)
      .all(userId) as unknown as BookingRow[];
    return rows.map(toBooking);
  }

  /** Marks a confirmed booking as cancelled. Returns false if it was not confirmed. */
  markCancelled(id: number, cancelledAt: string): boolean {
    const result = this.db
      .prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND status = 'confirmed'")
      .run(cancelledAt, id);
    return Number(result.changes) > 0;
  }

  /** Stores a confirmed booking; the total is computed in cents so it is exact. */
  create(booking: NewBooking): Booking {
    const result = this.db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_cents, total_price_cents, status, booked_at)
         VALUES (?, ?, ?, ?, ?, 'confirmed', ?)`,
      )
      .run(
        booking.userId,
        booking.eventId,
        booking.tickets,
        booking.unitPriceCents,
        booking.unitPriceCents * booking.tickets,
        booking.bookedAt,
      );
    return this.findById(Number(result.lastInsertRowid))!;
  }
}
