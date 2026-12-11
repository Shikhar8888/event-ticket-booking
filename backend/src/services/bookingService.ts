import type { Clock } from '../clock';
import { NotFoundError, ValidationError } from '../errors';
import type { Booking, BookingRepository } from '../repositories/bookingRepository';
import { toCents, type EventRepository } from '../repositories/eventRepository';
import { requirePositiveInteger, type Body } from '../validation';

/** Runs a unit of work atomically (see `runInTransaction`). */
export type TransactionRunner = <T>(work: () => T) => T;

/** Business rules for booking tickets. */
export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly clock: Clock,
    private readonly transaction: TransactionRunner,
  ) {}

  /**
   * Books tickets for an event. Every check and the seat update happen in one
   * transaction, so a rejected request never changes seats available.
   */
  book(userId: number, eventId: number, body: Body): Booking {
    const tickets = requirePositiveInteger(body, 'tickets', 'Tickets');

    return this.transaction(() => {
      const event = this.events.findById(eventId);
      if (!event) throw new NotFoundError(`Event ${eventId} not found`);

      const now = this.clock.now();
      if (new Date(event.startsAt).getTime() <= now.getTime()) {
        throw new ValidationError('This event has already started and can no longer be booked');
      }
      if (event.seatsAvailable === 0) {
        throw new ValidationError('This event is sold out');
      }
      if (tickets > event.seatsAvailable || !this.events.takeSeats(eventId, tickets)) {
        throw new ValidationError(
          `Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} available for this event`,
        );
      }

      return this.bookings.create({
        userId,
        eventId,
        tickets,
        unitPriceCents: toCents(event.ticketPrice),
        bookedAt: now.toISOString(),
      });
    });
  }
}
