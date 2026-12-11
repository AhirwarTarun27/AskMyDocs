import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';

const migrationsFolder = fileURLToPath(new URL('../../../drizzle', import.meta.url));

/** Any fixed number; every process that migrates takes the same advisory lock. */
const migrationLock = 7_340_211;

/**
 * Applies every migration not yet applied. Safe to run on each start, and from the API and
 * the worker at once: the advisory lock makes the second wait, then find nothing to do.
 */
export async function runMigrations(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [migrationLock]);
    await migrate(drizzle({ client }), { migrationsFolder });
  } finally {
    await client.query('select pg_advisory_unlock($1)', [migrationLock]);
    client.release();
  }
}
