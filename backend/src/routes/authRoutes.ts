import { Router } from 'express';
import type { AuthService } from '../services/authService';
import { asBody } from '../validation';

export function authRoutes(auth: AuthService): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    res.status(201).json(await auth.register(asBody(req.body)));
  });

  router.post('/login', async (req, res) => {
    res.json(await auth.login(asBody(req.body)));
  });

  return router;
}
