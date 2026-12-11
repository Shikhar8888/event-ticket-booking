import type { Database } from '../db/database';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'comedy', 'festival', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

/** An event as the rest of the application sees it (prices in currency units). */
export interface Event {
  id: number;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

/** The writable fields of an event. */
export type EventFields = Omit<Event, 'id' | 'createdAt' | 'updatedAt'>;

interface EventRow {
  id: number;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  starts_at: string;
  ticket_price_cents: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;

const toEvent = (row: EventRow): Event => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  venue: row.venue,
  category: row.category,
  startsAt: row.starts_at,
  ticketPrice: fromCents(row.ticket_price_cents),
  seatsAvailable: row.seats_available,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** Optional filters for searching events. Dates are ISO strings, prices in currency units. */
export interface EventSearchFilters {
  q?: string;
  name?: string;
  venue?: string;
  category?: Category;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Escapes LIKE wildcards (with '!' as the escape character) so user input is matched literally. */
const likePattern = (text: string): string => `%${text.replace(/[!%_]/g, (c) => `!${c}`)}%`;

/** Data access for the `events` table. */
export class EventRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
    return row && toEvent(row);
  }

  findByCode(code: string): Event | undefined {
    const row = this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventRow | undefined;
    return row && toEvent(row);
  }

  /** Events starting strictly after `now` that match every given filter, soonest first. */
  searchUpcoming(now: string, filters: EventSearchFilters = {}): Event[] {
    const where: string[] = ['starts_at > ?'];
    const params: (string | number)[] = [now];
    const add = (clause: string, ...values: (string | number)[]) => {
      where.push(clause);
      params.push(...values);
    };

    if (filters.q) {
      const pattern = likePattern(filters.q);
      add(
        "(name LIKE ? ESCAPE '!' OR venue LIKE ? ESCAPE '!' OR code LIKE ? ESCAPE '!' OR description LIKE ? ESCAPE '!')",
        pattern,
        pattern,
        pattern,
        pattern,
      );
    }
    if (filters.name) add("name LIKE ? ESCAPE '!'", likePattern(filters.name));
    if (filters.venue) add("venue LIKE ? ESCAPE '!'", likePattern(filters.venue));
    if (filters.category) add('category = ?', filters.category);
    if (filters.from) add('starts_at >= ?', filters.from);
    if (filters.to) add('starts_at <= ?', filters.to);
    if (filters.minPrice !== undefined) add('ticket_price_cents >= ?', toCents(filters.minPrice));
    if (filters.maxPrice !== undefined) add('ticket_price_cents <= ?', toCents(filters.maxPrice));

    const rows = this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at ASC, id ASC`)
      .all(...params) as unknown as EventRow[];
    return rows.map(toEvent);
  }

  create(fields: EventFields, now: string): Event {
    const result = this.db
      .prepare(
        `INSERT INTO events (code, name, description, venue, category, starts_at, ticket_price_cents, seats_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        fields.code,
        fields.name,
        fields.description,
        fields.venue,
        fields.category,
        fields.startsAt,
        toCents(fields.ticketPrice),
        fields.seatsAvailable,
        now,
        now,
      );
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, fields: EventFields, now: string): Event {
    this.db
      .prepare(
        `UPDATE events SET code = ?, name = ?, description = ?, venue = ?, category = ?, starts_at = ?,
           ticket_price_cents = ?, seats_available = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        fields.code,
        fields.name,
        fields.description,
        fields.venue,
        fields.category,
        fields.startsAt,
        toCents(fields.ticketPrice),
        fields.seatsAvailable,
        now,
        id,
      );
    return this.findById(id)!;
  }

  /**
   * Takes `count` seats only if that many are still available, in one statement,
   * so seats can never go negative. Returns false when there weren't enough.
   */
  takeSeats(id: number, count: number): boolean {
    const result = this.db
      .prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?')
      .run(count, id, count);
    return Number(result.changes) > 0;
  }

  /** Adds `count` seats (new capacity or tickets returned by a cancellation). */
  releaseSeats(id: number, count: number): void {
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(count, id);
  }

  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM events WHERE id = ?').run(id).changes) > 0;
  }
}
