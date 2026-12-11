import { and, eq, inArray } from 'drizzle-orm';
import { inProgressStatuses } from '@askmydocs/shared';
import type { Db } from '../../platform/db/client';
import { chunk, document, version, versionFile } from '../../platform/db/schema';

// Owner-scoped like every data function (invariant 1): the worker passes the userId
// carried in the job, so a job can only ever touch its own User's Version.

/** The Version's id if it belongs to the User, as a subquery for the statements below. */
function ownedVersion(db: Pick<Db, 'select'>, userId: string, versionId: number) {
  return db
    .select({ id: version.id })
    .from(version)
    .innerJoin(document, eq(document.id, version.documentId))
    .where(and(eq(version.id, versionId), eq(document.userId, userId)));
}

/**
 * Marks the Version Processing and returns its file bytes, or null when there is nothing
 * to do: the Document was deleted, or the Version already finished.
 */
export async function startProcessing(db: Db, userId: string, versionId: number) {
  const [started] = await db
    .update(version)
    .set({ status: 'processing' })
    .where(
      and(
        inArray(version.id, ownedVersion(db, userId, versionId)),
        inArray(version.status, [...inProgressStatuses]),
      ),
    )
    .returning({ id: version.id });
  if (!started) return null;
  const [file] = await db
    .select({ bytes: versionFile.bytes })
    .from(versionFile)
    .where(eq(versionFile.versionId, started.id));
  return file?.bytes ?? null;
}

/** Marks the Version Failed with a reason the User can read, and deletes its bytes. */
export function failVersion(db: Db, userId: string, versionId: number, reason: string) {
  return db.transaction(async (tx) => {
    const owned = ownedVersion(tx, userId, versionId);
    await tx
      .update(version)
      .set({ status: 'failed', failureReason: reason })
      .where(inArray(version.id, owned));
    await tx.delete(versionFile).where(inArray(versionFile.versionId, owned));
  });
}

export interface EmbeddedChunk {
  page: number;
  text: string;
  tokenCount: number;
  embedding: number[];
}

/** Stores the Chunks, marks the Version Ready with its embedding model, and deletes its bytes. */
export function completeVersion(
  db: Db,
  userId: string,
  versionId: number,
  chunks: EmbeddedChunk[],
  embeddingModel: string,
) {
  return db.transaction(async (tx) => {
    const [ready] = await tx
      .update(version)
      .set({ status: 'ready', embeddingModel })
      .where(inArray(version.id, ownedVersion(tx, userId, versionId)))
      .returning({ id: version.id });
    if (!ready) return; // Deleted while Processing: nothing to store.
    await tx.insert(chunk).values(chunks.map((c, position) => ({ ...c, versionId, position })));
    await tx.delete(versionFile).where(eq(versionFile.versionId, versionId));
  });
}
