import express from 'express';
import type { Pool } from 'pg';
import { endpoints, type HealthResponse } from '@askmydocs/shared';
import { route } from './route';

/** GET /health: whether the API is up and can reach Postgres. Needs no session. */
export function healthRoutes(pool: Pool) {
  const router = express.Router();
  route(router, endpoints.health, async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ status: 'ok', database: 'ok' } satisfies HealthResponse);
    } catch {
      res.status(503).json({ status: 'error', database: 'unreachable' } satisfies HealthResponse);
    }
  });
  return router;
}
