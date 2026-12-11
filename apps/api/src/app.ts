import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import type {
  ApiError,
  DocumentResponse,
  HealthResponse,
  WorkspaceResponse,
} from '@askmydocs/shared';
import { createAuth } from './platform/auth';
import type { Config } from './platform/config';
import { createDocument, deleteDocument, getDocument, listDocuments } from './data/documents';
import { createDb } from './platform/db/client';
import { errorName } from './platform/log';
import { countPages } from './platform/pdf';
import type { JobQueue } from './platform/queue';
import { requireSession } from './platform/session';
import { receiveFile } from './upload';

// zod 4's int() also refuses numbers beyond Number.MAX_SAFE_INTEGER.
const documentIdSchema = z.coerce.number().int().positive();

export interface AppDeps {
  pool: Pool;
  config: Config;
  queue: JobQueue;
}

/**
 * Builds the whole Express app without listening: server.ts and the tests both use it,
 * so tests drive exactly what production runs.
 */
export function createApp({ pool, config, queue }: AppDeps) {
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
      documents: documents.map(toSummary),
    } satisfies WorkspaceResponse);
  });

  userRoutes.post('/documents', receiveFile(config), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Choose a PDF to upload.' } satisfies ApiError);
      return;
    }
    const pages = await countPages(req.file.buffer);
    if (pages === null) {
      res.status(415).json({ error: 'This file is not a PDF we can open.' } satisfies ApiError);
      return;
    }
    if (pages > config.MAX_PAGES) {
      res.status(422).json({
        error: `This PDF has ${pages} pages; the limit is ${config.MAX_PAGES}.`,
      } satisfies ApiError);
      return;
    }
    const created = await createDocument(
      db,
      res.locals.user.id,
      { name: req.file.originalname, bytes: req.file.buffer, pageCount: pages },
      config.MAX_DOCUMENTS_PER_USER,
    );
    if (!created) {
      res.status(409).json({
        error: `You have reached the limit of ${config.MAX_DOCUMENTS_PER_USER} Documents. Delete one to upload another.`,
      } satisfies ApiError);
      return;
    }
    const { documentId, versionId } = created;
    try {
      await queue.sendProcessing({ userId: res.locals.user.id, versionId });
    } catch (err) {
      // Never queued, it would stay Queued for ever and count against the limit.
      await deleteDocument(db, res.locals.user.id, documentId);
      throw err;
    }
    const document = await getDocument(db, res.locals.user.id, documentId);
    res.status(201).json({ document: toSummary(document!) } satisfies DocumentResponse);
  });

  userRoutes.get('/documents/:id', async (req, res) => {
    const id = documentIdSchema.safeParse(req.params.id);
    const document = id.success ? await getDocument(db, res.locals.user.id, id.data) : undefined;
    if (!document) {
      res.status(404).json({ error: 'No such Document.' } satisfies ApiError);
      return;
    }
    res.json({ document: toSummary(document) } satisfies DocumentResponse);
  });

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

function toSummary<T extends { createdAt: Date }>(row: T) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}
