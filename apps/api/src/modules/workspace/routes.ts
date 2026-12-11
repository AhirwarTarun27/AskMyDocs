import express from 'express';
import type { WorkspaceResponse } from '@askmydocs/shared';
import type { Db } from '../../platform/db/client';
import { listDocuments, toSummary } from '../documents';

/** GET /workspace: the signed-in User and their Documents. Mount behind requireSession. */
export function workspaceRoutes({ db }: { db: Db }) {
  const router = express.Router();
  router.get('/workspace', async (_req, res) => {
    const { id, name, email } = res.locals.user;
    const documents = await listDocuments(db, id);
    res.json({
      user: { name, email },
      documents: documents.map(toSummary),
    } satisfies WorkspaceResponse);
  });
  return router;
}
