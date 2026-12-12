import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@askmydocs/shared';
import { createApp } from '../app';
import { recordingQueue } from '../test-support/queue';
import { loadConfig } from './config';
import { noAsk } from '../test-support/ask';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;

describe('GET /health', () => {
  const pool = new Pool({ connectionString: config.DATABASE_URL });
  afterAll(() => pool.end());

  it('reports ok when Postgres is reachable', async () => {
    const res = await request(
      createApp({ pool, config, queue: recordingQueue().queue, ...noAsk }),
    ).get('/health');

    expect(res.status).toBe(200);
    expect(healthResponseSchema.parse(res.body)).toEqual({ status: 'ok', database: 'ok' });
  });

  it('reports 503 when Postgres is unreachable', async () => {
    const deadPool = new Pool({ connectionString: 'postgres://127.0.0.1:1/none' });

    const res = await request(
      createApp({ pool: deadPool, config, queue: recordingQueue().queue, ...noAsk }),
    ).get('/health');
    await deadPool.end();

    expect(res.status).toBe(503);
    expect(healthResponseSchema.parse(res.body)).toEqual({
      status: 'error',
      database: 'unreachable',
    });
  });

  it('lets the web app read the response from a browser, and no other origin', async () => {
    const app = createApp({ pool, config, queue: recordingQueue().queue, ...noAsk });

    const fromWeb = await request(app).get('/health').set('Origin', webOrigin);
    const fromElsewhere = await request(app).get('/health').set('Origin', 'https://evil.example');

    expect(fromWeb.headers['access-control-allow-origin']).toBe(webOrigin);
    expect(fromWeb.headers['access-control-allow-credentials']).toBe('true');
    // A fixed origin is always echoed; the browser blocks any page whose origin does not match it.
    expect(fromElsewhere.headers['access-control-allow-origin']).toBe(webOrigin);
  });
});
