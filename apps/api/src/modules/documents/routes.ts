import express from 'express';
import { z } from 'zod';
import { type ApiError, type DocumentResponse, endpoints } from '@askmydocs/shared';
import type { Config } from '../../platform/config';
import { route } from '../../platform/route';
import { getDocument } from './data';
import { receiveFile } from './receive-file';
import { toSummary } from './summary';
import { type UploadDeps, type UploadResult, uploadDocument } from './upload';

// zod 4's int() also refuses numbers beyond Number.MAX_SAFE_INTEGER.
const documentIdSchema = z.coerce.number().int().positive();

/** POST /documents (upload) and GET /documents/:id. Mount behind requireSession. */
export function documentRoutes(deps: UploadDeps) {
  const { db, config } = deps;
  const router = express.Router();

  route(router, endpoints.uploadDocument, receiveFile(config), async (req, res) => {
    const file = req.file && { name: req.file.originalname, bytes: req.file.buffer };
    const result = await uploadDocument(deps, res.locals.user.id, file);
    if (result.kind === 'created') {
      res.status(201).json({ document: toSummary(result.document) } satisfies DocumentResponse);
      return;
    }
    const { status, error } = refusal(result, config);
    res.status(status).json({ error } satisfies ApiError);
  });

  route(router, endpoints.getDocument, async (req, res) => {
    const id = documentIdSchema.safeParse(req.params.id);
    const document = id.success ? await getDocument(db, res.locals.user.id, id.data) : undefined;
    if (!document) {
      res.status(404).json({ error: 'No such Document.' } satisfies ApiError);
      return;
    }
    res.json({ document: toSummary(document) } satisfies DocumentResponse);
  });

  return router;
}

/** The status code and message for an upload that stored nothing. */
function refusal(result: Exclude<UploadResult, { kind: 'created' }>, config: Config) {
  switch (result.kind) {
    case 'no-file':
      return { status: 400, error: 'Choose a PDF to upload.' };
    case 'not-a-pdf':
      return { status: 415, error: 'This file is not a PDF we can open.' };
    case 'too-many-pages':
      return {
        status: 422,
        error: `This PDF has ${result.pages} pages; the limit is ${config.MAX_PAGES}.`,
      };
    case 'document-limit':
      return {
        status: 409,
        error: `You have reached the limit of ${config.MAX_DOCUMENTS_PER_USER} Documents. Delete one to upload another.`,
      };
  }
}
