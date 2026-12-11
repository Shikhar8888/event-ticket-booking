import { Router } from 'express';
import { currentUser } from '../middleware/authenticate';
import type { BookingService } from '../services/bookingService';
import { parseId } from '../validation';

/** /api/bookings — mounted behind `authenticate`. */
export function bookingRoutes(bookings: BookingService): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    res.json(bookings.listForUser(currentUser(req).id));
  });

  router.post('/:id/cancel', (req, res) => {
    res.json(bookings.cancel(currentUser(req).id, parseId(req.params.id, 'Booking')));
  });

  return router;
}
