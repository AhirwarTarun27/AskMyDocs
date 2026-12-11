import { desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { document, version, versionFile } from '../db/schema';

// Owner-scoped data access (invariant 1): every function takes the owner's userId and
// touches only that User's rows. Routes never query tables directly.

/** The User's Documents, newest first, each with its Latest Version's status. */
export function listDocuments(db: Db, userId: string) {
  const latest = db
    .select({ status: version.status, failureReason: version.failureReason })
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
      createdAt: document.createdAt,
    })
    .from(document)
    .innerJoinLateral(latest, () => sql`true`)
    .where(eq(document.userId, userId))
    .orderBy(desc(document.createdAt), desc(document.id));
}

/** Stores an uploaded file as a new Document with one Queued Version holding its bytes. */
export function createUpload(db: Db, userId: string, file: { name: string; bytes: Buffer }) {
  return db.transaction(async (tx) => {
    // A single-row insert with returning() always yields exactly one row.
    const [doc] = await tx.insert(document).values({ userId, name: file.name }).returning();
    if (!doc) throw new Error('document insert returned no row');
    const [ver] = await tx
      .insert(version)
      .values({ documentId: doc.id, fileName: file.name, sizeBytes: file.bytes.length })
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
        createdAt: doc.createdAt,
      },
    };
  });
}
