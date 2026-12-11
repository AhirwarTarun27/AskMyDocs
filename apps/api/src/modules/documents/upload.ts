import type { Config } from '../../platform/config';
import type { Db } from '../../platform/db/client';
import { countPages } from '../../platform/pdf';
import type { JobQueue } from '../../platform/queue';
import { createDocument, deleteDocument, getDocument } from './data';

export interface UploadDeps {
  db: Db;
  queue: JobQueue;
  config: Pick<Config, 'MAX_PAGES' | 'MAX_DOCUMENTS_PER_USER'>;
}

export interface UploadedFile {
  name: string;
  bytes: Buffer;
}

type StoredDocument = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

export type UploadResult =
  | { kind: 'no-file' }
  | { kind: 'not-a-pdf' }
  | { kind: 'too-many-pages'; pages: number; maxPages: number }
  | { kind: 'document-limit'; maxDocuments: number }
  | { kind: 'created'; document: StoredDocument };

/**
 * Upload: checks the PDF and the User's limits, stores it as a new Document with a Queued
 * Version, and queues that Version for Processing.
 */
export async function uploadDocument(
  { db, queue, config }: UploadDeps,
  userId: string,
  file: UploadedFile | undefined,
): Promise<UploadResult> {
  if (!file) return { kind: 'no-file' };
  const pages = await countPages(file.bytes);
  if (pages === null) return { kind: 'not-a-pdf' };
  if (pages > config.MAX_PAGES) {
    return { kind: 'too-many-pages', pages, maxPages: config.MAX_PAGES };
  }
  const created = await createDocument(
    db,
    userId,
    { name: file.name, bytes: file.bytes, pageCount: pages },
    config.MAX_DOCUMENTS_PER_USER,
  );
  if (!created) return { kind: 'document-limit', maxDocuments: config.MAX_DOCUMENTS_PER_USER };
  const { documentId, versionId } = created;
  try {
    await queue.sendProcessing({ userId, versionId });
  } catch (err) {
    // Never queued, it would stay Queued for ever and count against the limit.
    await deleteDocument(db, userId, documentId);
    throw err;
  }
  const document = await getDocument(db, userId, documentId);
  return { kind: 'created', document: document! };
}
