import { Pool } from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../config';
import { runMigrations } from './migrate';

describe('runMigrations', () => {
  const pool = new Pool({ connectionString: loadConfig().DATABASE_URL });
  afterAll(() => pool.end());

  it('enables pgvector, and running twice is harmless', async () => {
    await runMigrations(pool);
    await runMigrations(pool);

    const { rows } = await pool.query(
      "select extversion from pg_extension where extname = 'vector'",
    );
    expect(rows).toHaveLength(1);
  });
});
