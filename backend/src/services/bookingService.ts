import type { Clock } from '../clock';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors';
import type { Booking, BookingRepository } from '../repositories/bookingRepository';
import { toCents, type EventRepository } from '../repositories/eventRepository';
import { requirePositiveInteger, type Body } from '../validation';
import { hasStarted } from './eventTiming';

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
      if (hasStarted(event.startsAt, now)) {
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

  listForUser(userId: number): Booking[] {
    return this.bookings.listByUser(userId);
  }

  /**
   * Cancels a booking: only its owner may do so, only once, and only before the
   * event starts. The tickets go back to the event's seats available.
   */
  cancel(userId: number, bookingId: number): Booking {
    return this.transaction(() => {
      const booking = this.bookings.findById(bookingId);
      if (!booking) throw new NotFoundError(`Booking ${bookingId} not found`);
      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }
      if (booking.status === 'cancelled') {
        throw new ConflictError('This booking is already cancelled');
      }
      const now = this.clock.now();
      if (hasStarted(booking.event.startsAt, now)) {
        throw new ValidationError('This event has already started, so the booking can no longer be cancelled');
      }

      this.bookings.markCancelled(bookingId, now.toISOString());
      this.events.releaseSeats(booking.eventId, booking.tickets);
      return this.bookings.findById(bookingId)!;
    });
  }
}
