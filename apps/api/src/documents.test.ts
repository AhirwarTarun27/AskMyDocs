import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { apiErrorSchema, documentResponseSchema, workspaceResponseSchema } from '@askmydocs/shared';
import { createApp } from './app';
import { loadConfig } from './config';
import type { JobQueue } from './queue';
import { recordingQueue } from './test-support/queue';
import { deleteDocument } from './data/documents';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { makePdf } from './test-support/pdf';
import { type TestUser, testUsers } from './test-support/users';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const { queue, jobs } = recordingQueue();
const app = createApp({ pool, config, queue });
const { signUp, deleteAll } = testUsers(app, webOrigin);

beforeAll(() => runMigrations(pool));
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

const twoPagePdf = makePdf([['Page one says hello.'], ['Page two talks about refunds.']]);

/** An app with tiny limits, so limit tests stay fast. */
function appWithLimits(limits: Partial<typeof config>) {
  return createApp({ pool, config: { ...config, ...limits }, queue: recordingQueue().queue });
}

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
    const { document } = documentResponseSchema.parse(res.body);
    expect(document).toMatchObject({ name: 'lease.pdf', status: 'queued', pageCount: 2 });
    expect((await workspace(alice)).documents).toEqual([
      expect.objectContaining({ id: document.id, name: 'lease.pdf', status: 'queued' }),
    ]);
    expect((await workspace(bob)).documents).toEqual([]);
    expect(jobs).toContainEqual({ userId: alice.userId, versionId: expect.any(Number) });
  });

  it('refuses a file over the size limit, and stores nothing', async () => {
    const small = appWithLimits({ MAX_FILE_MB: 1 });
    const carol = await signUp();
    const overOneMb = Buffer.concat([twoPagePdf, Buffer.alloc(1024 * 1024)]);

    const res = await request(small)
      .post('/documents')
      .set('Origin', webOrigin)
      .set('Cookie', carol.cookie)
      .attach('file', overOneMb, { filename: 'big.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'This file is over the 1 MB limit.' });
    expect((await workspace(carol)).documents).toEqual([]);
  });

  it('refuses a file that is not a PDF, even when named like one', async () => {
    const dave = await signUp();

    const res = await upload(dave, Buffer.from('just some text'), 'notes.pdf');

    expect(res.status).toBe(415);
    expect(res.body).toEqual({ error: 'This file is not a PDF we can open.' });
    expect((await workspace(dave)).documents).toEqual([]);
  });

  it('refuses a PDF over the page limit', async () => {
    const onePage = appWithLimits({ MAX_PAGES: 1 });
    const erin = await signUp();

    const res = await request(onePage)
      .post('/documents')
      .set('Origin', webOrigin)
      .set('Cookie', erin.cookie)
      .attach('file', twoPagePdf, { filename: 'two.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: 'This PDF has 2 pages; the limit is 1.' });
    expect((await workspace(erin)).documents).toEqual([]);
  });

  it('refuses a new Document once the User has reached the Document limit', async () => {
    const oneDocument = appWithLimits({ MAX_DOCUMENTS_PER_USER: 1 });
    const frank = await signUp();
    const send = (name: string) =>
      request(oneDocument)
        .post('/documents')
        .set('Origin', webOrigin)
        .set('Cookie', frank.cookie)
        .attach('file', twoPagePdf, { filename: name, contentType: 'application/pdf' });

    expect((await send('first.pdf')).status).toBe(201);
    const second = await send('second.pdf');

    expect(second.status).toBe(409);
    expect(second.body).toEqual({
      error: 'You have reached the limit of 1 Documents. Delete one to upload another.',
    });
    expect((await workspace(frank)).documents.map((d) => d.name)).toEqual(['first.pdf']);
  });

  it('keeps no Document when its job cannot be queued, and logs no error text', async () => {
    const failingQueue: JobQueue = {
      sendProcessing: () => Promise.reject(new Error('insert failed: lease.pdf')),
    };
    const noQueue = createApp({ pool, config, queue: failingQueue });
    const henry = await signUp();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(noQueue)
      .post('/documents')
      .set('Origin', webOrigin)
      .set('Cookie', henry.cookie)
      .attach('file', twoPagePdf, { filename: 'lease.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(500);
    expect(apiErrorSchema.parse(res.body).error).toMatch(/try again/i);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/insert failed|lease/);
    logged.mockRestore();
    expect((await workspace(henry)).documents).toEqual([]);
  });

  it('keeps a file name written in any language', async () => {
    const grace = await signUp();

    const res = await upload(grace, twoPagePdf, 'résumé 履歴書.pdf');

    expect(documentResponseSchema.parse(res.body).document.name).toBe('résumé 履歴書.pdf');
  });
});

describe('GET /documents/:id', () => {
  it('shows a Document and its Version Status to its owner only', async () => {
    const owner = await signUp();
    const other = await signUp();
    const uploaded = documentResponseSchema.parse(
      (await upload(owner, twoPagePdf, 'contract.pdf')).body,
    ).document;
    const read = (user: TestUser, id: string | number) =>
      user.agent.get(`/documents/${id}`).set('Origin', webOrigin);

    const mine = await read(owner, uploaded.id);
    expect(mine.status).toBe(200);
    expect(documentResponseSchema.parse(mine.body).document).toEqual(uploaded);

    // Another User cannot tell it from a Document that does not exist.
    const theirs = await read(other, uploaded.id);
    expect(theirs.status).toBe(404);
    expect(theirs.body).toEqual({ error: 'No such Document.' });
    expect((await read(owner, 'not-a-number')).status).toBe(404);
    expect((await read(owner, '99999999999999999999')).status).toBe(404);
  });
});

describe('deleteDocument', () => {
  it("deletes the User's own Document, never another User's", async () => {
    const owner = await signUp();
    const other = await signUp();
    const { id } = documentResponseSchema.parse(
      (await upload(owner, twoPagePdf, 'mine.pdf')).body,
    ).document;

    await deleteDocument(db, other.userId, id);
    expect((await workspace(owner)).documents.map((d) => d.id)).toEqual([id]);

    await deleteDocument(db, owner.userId, id);
    expect((await workspace(owner)).documents).toEqual([]);
  });
});
