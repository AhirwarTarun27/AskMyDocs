import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import type { HealthResponse, WorkspaceResponse } from '@askmydocs/shared';
import { createAuth } from './auth';
import type { Config } from './config';
import { listDocuments } from './data/documents';
import { createDb } from './db/client';
import { requireSession } from './session';

export interface AppDeps {
  pool: Pool;
  config: Config;
}

/**
 * Builds the whole Express app without listening: server.ts and the tests both use it,
 * so tests drive exactly what production runs.
 */
export function createApp({ pool, config }: AppDeps) {
  const db = createDb(pool);
  const auth = createAuth({
    db,
    secret: config.BETTER_AUTH_SECRET,
    baseURL: config.BETTER_AUTH_URL,
    webOrigin: config.WEB_ORIGIN,
  });

  const app = express();
  app.disable('x-powered-by');
  // Only the web app may call the API from a browser, with cookies.
  app.use(cors({ origin: config.WEB_ORIGIN, credentials: true }));

  // Before any body parser: Better Auth reads the raw request stream itself.
  app.all('/api/auth/*splat', toNodeHandler(auth));

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('select 1');
      res.json({ status: 'ok', database: 'ok' } satisfies HealthResponse);
    } catch {
      res.status(503).json({ status: 'error', database: 'unreachable' } satisfies HealthResponse);
    }
  });

  // Every route touching user data goes on this router, so none can skip the session check.
  const userRoutes = express.Router();
  userRoutes.use(requireSession(auth));

  userRoutes.get('/workspace', async (_req, res) => {
    const { id, name, email } = res.locals.user;
    const documents = await listDocuments(db, id);
    res.json({
      user: { name, email },
      documents: documents.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() })),
    } satisfies WorkspaceResponse);
  });

  app.use(userRoutes);
  return app;
}
