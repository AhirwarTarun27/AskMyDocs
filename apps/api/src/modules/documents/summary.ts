import type { Db } from '../../platform/db/client';
import { listDocuments } from './data';

/** A Document row as the API sends it: dates as ISO strings. */
export function toSummary<T extends { createdAt: Date }>(row: T) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

/** The User's Documents, newest first, as the API sends them. */
export async function listDocumentSummaries(db: Db, userId: string) {
  return (await listDocuments(db, userId)).map(toSummary);
}
