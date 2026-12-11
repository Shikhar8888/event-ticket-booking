import type { Clock } from '../clock';
import { ConflictError, NotFoundError } from '../errors';
import type { Event, EventRepository } from '../repositories/eventRepository';
import { requirePositiveInteger, type Body } from '../validation';
import { parseEventFields } from './eventValidation';
import { parseSearchFilters } from './searchFilters';

/** Business rules for managing events (who may change them is enforced by the routes). */
export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  listUpcoming(): Event[] {
    return this.events.searchUpcoming(this.clock.now().toISOString());
  }

  /** Upcoming events matching the (untrusted) query-string filters. */
  search(query: Record<string, unknown>): Event[] {
    return this.events.searchUpcoming(this.clock.now().toISOString(), parseSearchFilters(query));
  }

  getById(id: number): Event {
    const event = this.events.findById(id);
    if (!event) throw new NotFoundError(`Event ${id} not found`);
    return event;
  }

  create(body: Body): Event {
    const now = this.clock.now();
    const fields = parseEventFields(body, 'create', now);
    this.ensureCodeIsFree(fields.code);
    return this.events.create(fields, now.toISOString());
  }

  update(id: number, body: Body): Event {
    const existing = this.getById(id);
    const now = this.clock.now();
    const changes = parseEventFields(body, 'update', now);
    if (changes.code !== undefined) this.ensureCodeIsFree(changes.code, id);
    const { id: _id, createdAt: _c, updatedAt: _u, ...current } = existing;
    return this.events.update(id, { ...current, ...changes }, now.toISOString());
  }

  /** Adds capacity to an event, e.g. `{ "seats": 50 }`. */
  addSeats(id: number, body: Body): Event {
    this.getById(id);
    const seats = requirePositiveInteger(body, 'seats', 'Seats');
    this.events.releaseSeats(id, seats);
    return this.getById(id);
  }

  delete(id: number): void {
    if (!this.events.delete(id)) throw new NotFoundError(`Event ${id} not found`);
  }

  /** Event codes are unique; the event being updated may keep its own code. */
  private ensureCodeIsFree(code: string, exceptEventId?: number): void {
    const owner = this.events.findByCode(code);
    if (owner && owner.id !== exceptEventId) {
      throw new ConflictError(`Event code "${code}" already exists`);
    }
  }
}
