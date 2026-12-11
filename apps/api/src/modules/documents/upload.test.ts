import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { loadConfig } from '../../platform/config';
import { createDb } from '../../platform/db/client';
import { runMigrations } from '../../platform/db/migrate';
import { makePdf } from '../../test-support/pdf';
import { recordingQueue } from '../../test-support/queue';
import { testUsers } from '../../test-support/users';
import { uploadDocument } from './upload';
import { noAsk } from '../../test-support/ask';

const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const { queue, jobs } = recordingQueue();
const { signUp, deleteAll } = testUsers(
  createApp({ pool, config, queue, ...noAsk }),
  config.WEB_ORIGIN,
);
const limits = { MAX_PAGES: 1, MAX_DOCUMENTS_PER_USER: 1 };

beforeAll(() => runMigrations(pool));
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

describe('uploadDocument', () => {
  it('stores and queues a PDF within the limits, then refuses the next Document', async () => {
    const { userId } = await signUp();
    const deps = { db, queue, config: limits };
    const pdf = { name: 'lease.pdf', bytes: makePdf([['Hello.']]) };

    const created = await uploadDocument(deps, userId, pdf);

    expect(created).toMatchObject({
      kind: 'created',
      document: { name: 'lease.pdf', status: 'queued', pageCount: 1 },
    });
    expect(jobs).toContainEqual({ userId, versionId: expect.any(Number) });
    expect(await uploadDocument(deps, userId, pdf)).toEqual({
      kind: 'document-limit',
      maxDocuments: 1,
    });
  });

  it('refuses a missing file, a file that is not a PDF, and one over the page limit', async () => {
    const { userId } = await signUp();
    const deps = { db, queue, config: limits };

    expect(await uploadDocument(deps, userId, undefined)).toEqual({ kind: 'no-file' });
    expect(
      await uploadDocument(deps, userId, { name: 'a.pdf', bytes: Buffer.from('text') }),
    ).toEqual({ kind: 'not-a-pdf' });
    expect(
      await uploadDocument(deps, userId, { name: 'b.pdf', bytes: makePdf([['1'], ['2']]) }),
    ).toEqual({ kind: 'too-many-pages', pages: 2, maxPages: 1 });
  });
});
