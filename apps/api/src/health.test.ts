import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@askmydocs/shared';
import { createApp } from './app';
import { loadConfig } from './config';

describe('GET /health', () => {
  const pool = new Pool({ connectionString: loadConfig().DATABASE_URL });
  afterAll(() => pool.end());

  it('reports ok when Postgres is reachable', async () => {
    const res = await request(createApp({ pool })).get('/health');

    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(res.body)).toEqual({ status: 'ok', database: 'ok' });
  });

  it('reports 503 when Postgres is unreachable', async () => {
    const deadPool = new Pool({ connectionString: 'postgres://nobody:none@127.0.0.1:1/none' });

    const res = await request(createApp({ pool: deadPool })).get('/health');
    await deadPool.end();

    expect(res.status).toBe(503);
    expect(healthResponseSchema.parse(res.body)).toEqual({ status: 'error', database: 'unreachable' });
  });
});
