import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { uploadResponseSchema, workspaceResponseSchema } from '@askmydocs/shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { makePdf } from './test-support/pdf';
import { type TestUser, testUsers } from './test-support/users';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const app = createApp({ pool, config });
const { signUp, deleteAll } = testUsers(app, webOrigin);

beforeAll(() => runMigrations(pool));
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

const twoPagePdf = makePdf([['Page one says hello.'], ['Page two talks about refunds.']]);

function upload(user: TestUser, bytes: Buffer, fileName: string) {
  return user.agent
    .post('/documents')
    .set('Origin', webOrigin)
    .attach('file', bytes, { filename: fileName, contentType: 'application/pdf' });
}

async function workspace(user: TestUser) {
  const res = await user.agent.get('/workspace').set('Origin', webOrigin);
  return workspaceResponseSchema.parse(res.body);
}

describe('POST /documents', () => {
  it('stores an uploaded PDF as a Queued Document, seen only by its owner', async () => {
    const alice = await signUp();
    const bob = await signUp();

    const res = await upload(alice, twoPagePdf, 'lease.pdf');

    expect(res.status).toBe(201);
    const { document } = uploadResponseSchema.parse(res.body);
    expect(document).toMatchObject({ name: 'lease.pdf', status: 'queued' });
    expect((await workspace(alice)).documents).toEqual([
      expect.objectContaining({ id: document.id, name: 'lease.pdf', status: 'queued' }),
    ]);
    expect((await workspace(bob)).documents).toEqual([]);
  });
});
