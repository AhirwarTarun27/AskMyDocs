import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import { z } from 'zod';
import type {
  DocumentResponse,
  HealthResponse,
  UploadResponse,
  WorkspaceResponse,
} from '@askmydocs/shared';
import { createAuth } from './auth';
import type { Config } from './config';
import { createUpload, getDocument, listDocuments } from './data/documents';
import { createDb } from './db/client';
import { countPages } from './pdf';
import type { JobQueue } from './queue';
import { requireSession } from './session';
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
      res.status(400).json({ error: 'Choose a PDF to upload.' });
      return;
    }
    const pages = await countPages(req.file.buffer);
    if (pages === null) {
      res.status(415).json({ error: 'This file is not a PDF we can open.' });
      return;
    }
    if (pages > config.MAX_PAGES) {
      res
        .status(422)
        .json({ error: `This PDF has ${pages} pages; the limit is ${config.MAX_PAGES}.` });
      return;
    }
    const created = await createUpload(
      db,
      res.locals.user.id,
      { name: req.file.originalname, bytes: req.file.buffer, pageCount: pages },
      config.MAX_DOCUMENTS_PER_USER,
    );
    if (!created) {
      res.status(409).json({
        error: `You have reached the limit of ${config.MAX_DOCUMENTS_PER_USER} Documents. Delete one to upload another.`,
      });
      return;
    }
    const { document, versionId } = created;
    await queue.sendProcessing({ userId: res.locals.user.id, versionId });
    res.status(201).json({ document: toSummary(document) } satisfies UploadResponse);
  });

  userRoutes.get('/documents/:id', async (req, res) => {
    const id = documentIdSchema.safeParse(req.params.id);
    const document = id.success ? await getDocument(db, res.locals.user.id, id.data) : undefined;
    if (!document) {
      res.status(404).json({ error: 'No such Document.' });
      return;
    }
    res.json({ document: toSummary(document) } satisfies DocumentResponse);
  });

  app.use(userRoutes);
  return app;
}

function toSummary<T extends { createdAt: Date }>(row: T) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}
