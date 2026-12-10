import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import type { HealthResponse } from '@askmydocs/shared';

export interface AppDeps {
  pool: Pool;
  /** The web app's origin: the only one allowed to call the API from a browser, with cookies. */
  webOrigin: string;
}

/** Builds the Express app without listening, so tests can drive it over HTTP in-process. */
export function createApp({ pool, webOrigin }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: webOrigin, credentials: true }));

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ status: 'ok', database: 'ok' } satisfies HealthResponse);
    } catch {
      res.status(503).json({ status: 'error', database: 'unreachable' } satisfies HealthResponse);
    }
  });

  return app;
}
