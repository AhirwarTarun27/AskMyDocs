import { and, desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { document, user, version, versionFile } from '../db/schema';

// Owner-scoped data access (invariant 1): every function takes the owner's userId and
// touches only that User's rows. Routes never query tables directly.

/** The User's Documents, newest first, each with its Latest Version's status. */
export function listDocuments(db: Db, userId: string) {
  return documentSummaries(db, userId);
}

/** One of the User's Documents, or undefined if they have none with this id. */
export async function getDocument(db: Db, userId: string, documentId: number) {
  const [found] = await documentSummaries(db, userId, documentId);
  return found;
}

function documentSummaries(db: Db, userId: string, documentId?: number) {
  const latest = db
    .select({
      status: version.status,
      failureReason: version.failureReason,
      pageCount: version.pageCount,
    })
    .from(version)
    .where(eq(version.documentId, document.id))
    .orderBy(desc(version.id))
    .limit(1)
    .as('latest');

  return db
    .select({
      id: document.id,
      name: document.name,
      status: latest.status,
      failureReason: latest.failureReason,
      pageCount: latest.pageCount,
      createdAt: document.createdAt,
    })
    .from(document)
    .innerJoinLateral(latest, () => sql`true`)
    .where(
      and(
        eq(document.userId, userId),
        documentId === undefined ? undefined : eq(document.id, documentId),
      ),
    )
    .orderBy(desc(document.createdAt), desc(document.id));
}

export interface Pdf {
  name: string;
  bytes: Buffer;
  pageCount: number;
}

/**
 * Stores a PDF as a new Document with one Queued Version holding its bytes,
 * or returns null when the User already has `maxDocuments` Documents.
 */
export function createDocument(db: Db, userId: string, file: Pdf, maxDocuments: number) {
  return db.transaction(async (tx) => {
    // Locking the User's row makes concurrent uploads count one after another.
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for('update');
    if ((await tx.$count(document, eq(document.userId, userId))) >= maxDocuments) return null;

    // A single-row insert with returning() always yields exactly one row.
    const [doc] = await tx.insert(document).values({ userId, name: file.name }).returning();
    if (!doc) throw new Error('document insert returned no row');
    const [ver] = await tx
      .insert(version)
      .values({
        documentId: doc.id,
        fileName: file.name,
        sizeBytes: file.bytes.length,
        pageCount: file.pageCount,
      })
      .returning();
    if (!ver) throw new Error('version insert returned no row');
    await tx.insert(versionFile).values({ versionId: ver.id, bytes: file.bytes });
    return {
      versionId: ver.id,
      document: {
        id: doc.id,
        name: doc.name,
        status: ver.status,
        failureReason: ver.failureReason,
        pageCount: file.pageCount,
        createdAt: doc.createdAt,
      },
    };
  });
}

/** Deletes one of the User's Documents; its Versions, Chunks and file bytes go with it. */
export async function deleteDocument(db: Db, userId: string, documentId: number) {
  await db.delete(document).where(and(eq(document.id, documentId), eq(document.userId, userId)));
}
