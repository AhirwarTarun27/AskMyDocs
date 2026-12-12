import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import type { ApiError } from '@askmydocs/shared';
import { type AnswerModel, askRoutes } from './modules/ask';
import { documentRoutes } from './modules/documents';
import type { Embedder } from './modules/processing';
import { workspaceRoutes } from './modules/workspace';
import { createAuth } from './platform/auth';
import type { Config } from './platform/config';
import { createDb } from './platform/db/client';
import { healthRoutes } from './platform/health';
import { requireWebOrigin } from './platform/origin';
import { errorName } from './platform/log';
import type { JobQueue } from './platform/queue';
import { requireSession } from './platform/session';

export interface AppDeps {
  pool: Pool;
  config: Config;
  queue: JobQueue;
  answerModel: AnswerModel;
  /** Loads the embedding model on the first Question, not at startup. */
  loadEmbedder: () => Promise<Embedder>;
}

/**
 * Builds the whole Express app without listening: server.ts and the tests both use it,
 * so tests drive exactly what production runs.
 */
export function createApp({ pool, config, queue, answerModel, loadEmbedder }: AppDeps) {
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

  app.use(healthRoutes(pool));

  // Every route touching user data goes on this router, so none can skip the origin and
  // session checks.
  const userRoutes = express.Router();
  userRoutes.use(requireWebOrigin(config.WEB_ORIGIN));
  userRoutes.use(requireSession(auth));
  userRoutes.use(workspaceRoutes({ db }));
  userRoutes.use(documentRoutes({ db, config, queue }));
  userRoutes.use(
    askRoutes({
      db,
      answerModel,
      loadEmbedder,
      relevanceThreshold: config.RELEVANCE_THRESHOLD,
    }),
  );

  app.use(userRoutes);
  app.use(handleError);
  return app;
}

/**
 * Replaces Express's default handler, which prints the whole error: its message can hold
 * query values, i.e. Document text (invariant 6).
 */
const handleError: ErrorRequestHandler = (err, req, res, _next) => {
  console.error(`${req.method} ${req.path} threw ${errorName(err)}`);
  res
    .status(500)
    .json({ error: 'Something went wrong on our side. Try again.' } satisfies ApiError);
};
