import { Router, type RequestHandler } from 'express';
import { requireAdmin } from '../middleware/authenticate';
import type { EventService } from '../services/eventService';
import { asBody, parseId } from '../validation';

/** /api/events — mounted behind `authenticate`, so every route needs a valid token. */
export function eventRoutes(events: EventService): Router {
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

  const adminOnly: RequestHandler[] = [requireAdmin];

  router.post('/', ...adminOnly, (req, res) => {
    res.status(201).json(events.create(asBody(req.body)));
  });

  router.put('/:id', ...adminOnly, (req, res) => {
    res.json(events.update(parseId(req.params.id, 'Event'), asBody(req.body)));
  });

  router.delete('/:id', ...adminOnly, (req, res) => {
    events.delete(parseId(req.params.id, 'Event'));
    res.status(204).end();
  });

  return router;
}
