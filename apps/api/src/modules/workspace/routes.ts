import express from 'express';
import { endpoints, type WorkspaceResponse } from '@askmydocs/shared';
import type { Db } from '../../platform/db/client';
import { route } from '../../platform/route';
import { listDocumentSummaries } from '../documents';

/** GET /workspace: the signed-in User and their Documents. Mount behind requireSession. */
export function workspaceRoutes({ db }: { db: Db }) {
  const router = express.Router();
  route(router, endpoints.workspace, async (_req, res) => {
    const { id, name, email } = res.locals.user;
    res.json({
      user: { name, email },
      documents: await listDocumentSummaries(db, id),
    } satisfies WorkspaceResponse);
  });
  return router;
}
