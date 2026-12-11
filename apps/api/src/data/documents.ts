import { desc, eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { document } from '../db/schema';

// Owner-scoped data access (invariant 1): every function takes the owner's userId and
// touches only that User's rows. Routes never query tables directly.

/** The User's Documents, newest first. */
export function listDocuments(db: Db, userId: string) {
  return db
    .select({ id: document.id, name: document.name, createdAt: document.createdAt })
    .from(document)
    .where(eq(document.userId, userId))
    .orderBy(desc(document.createdAt));
}

/** Records a new Document for the User. */
export async function createDocument(db: Db, userId: string, name: string) {
  const [created] = await db.insert(document).values({ userId, name }).returning();
  return created;
}
