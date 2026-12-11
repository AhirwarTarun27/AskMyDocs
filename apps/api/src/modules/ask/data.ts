import { and, cosineDistance, desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../../platform/db/client';
import { chunk, document, version } from '../../platform/db/schema';

// Owner-scoped like every data function (invariant 1).

/**
 * The User's `limit` Chunks closest to the Question's Embedding, most similar first, from
 * Latest Versions that are Ready (ADR 0006). Similarity is cosine, from -1 to 1.
 */
export function retrieveChunks(db: Db, userId: string, embedding: number[], limit: number) {
  const latestVersionId = db
    .select({ id: version.id })
    .from(version)
    .where(eq(version.documentId, document.id))
    .orderBy(desc(version.id))
    .limit(1);
  const similarity = sql<number>`1 - (${cosineDistance(chunk.embedding, embedding)})`;

  return db
    .select({
      documentId: document.id,
      documentName: document.name,
      page: chunk.page,
      text: chunk.text,
      similarity,
    })
    .from(chunk)
    .innerJoin(version, eq(version.id, chunk.versionId))
    .innerJoin(document, eq(document.id, version.documentId))
    .where(
      and(
        eq(document.userId, userId),
        eq(version.status, 'ready'),
        eq(version.id, latestVersionId),
      ),
    )
    .orderBy(cosineDistance(chunk.embedding, embedding))
    .limit(limit);
}
