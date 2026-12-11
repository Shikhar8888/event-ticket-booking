import { Router } from 'express';
import { currentUser, requireAdmin } from '../middleware/authenticate';
import type { BookingService } from '../services/bookingService';
import type { EventService } from '../services/eventService';
import { asBody, parseId } from '../validation';

/** /api/events — mounted behind `authenticate`, so every route needs a valid token. */
export function eventRoutes(events: EventService, bookings: BookingService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(events.listUpcoming());
  });

  // Registered before '/:id' so "search" is not treated as an event id.
  router.get('/search', (req, res) => {
    res.json(events.search(req.query));
  });

  router.get('/:id', (req, res) => {
    res.json(events.getById(parseId(req.params.id, 'Event')));
  });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json(events.create(asBody(req.body)));
  });

  router.put('/:id', requireAdmin, (req, res) => {
    res.json(events.update(parseId(req.params.id, 'Event'), asBody(req.body)));
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    events.delete(parseId(req.params.id, 'Event'));
    res.status(204).end();
  });

  router.post('/:id/book', (req, res) => {
    const booking = bookings.book(currentUser(req).id, parseId(req.params.id, 'Event'), asBody(req.body));
    res.status(201).json(booking);
  });

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    res.json(events.addSeats(parseId(req.params.id, 'Event'), asBody(req.body)));
  });

  return router;
}
