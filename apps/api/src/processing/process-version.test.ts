import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { workspaceResponseSchema } from '@askmydocs/shared';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { createDb } from '../db/client';
import { runMigrations } from '../db/migrate';
import { chunk, version, versionFile } from '../db/schema';
import { type FixturePage, makePdf } from '../test-support/pdf';
import { recordingQueue } from '../test-support/queue';
import { type TestUser, testUsers } from '../test-support/users';
import { type Embedder, embeddingModel, loadEmbedder, maxTokens } from './embedder';
import { processVersion, runProcessingJob } from './process-version';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const { queue, jobs } = recordingQueue();
const app = createApp({ pool, config, queue });
const { signUp, deleteAll } = testUsers(app, webOrigin);
let embedder: Embedder;

beforeAll(async () => {
  await runMigrations(pool);
  embedder = await loadEmbedder();
}, 120_000);
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

/** Uploads over HTTP and returns the job the API sent to the worker. */
async function uploadAndGetJob(user: TestUser, pages: FixturePage[]) {
  const res = await user.agent
    .post('/documents')
    .set('Origin', webOrigin)
    .attach('file', makePdf(pages), { filename: 'fixture.pdf', contentType: 'application/pdf' });
  expect(res.status).toBe(201);
  const job = jobs.at(-1);
  expect(job?.userId).toBe(user.userId);
  return job!;
}

async function onlyDocument(user: TestUser) {
  const res = await user.agent.get('/workspace').set('Origin', webOrigin);
  const [document] = workspaceResponseSchema.parse(res.body).documents;
  return document;
}

// Forty lines of ten words: about 400 words, more than one Chunk.
const longPage = Array.from(
  { length: 40 },
  (_, i) => `Line ${i + 1} of the lease explains rent deposits repairs and notice.`,
);

describe('processVersion', () => {
  it('turns a multi-page PDF into Ready Chunks with page numbers, then deletes the file bytes', async () => {
    const alice = await signUp();
    const job = await uploadAndGetJob(alice, [
      longPage,
      ['The second page covers pets.'],
      ['The third page covers parking.'],
    ]);

    await processVersion({ db, embedder }, job);

    expect(await onlyDocument(alice)).toMatchObject({ status: 'ready', failureReason: null });
    const chunks = await db.select().from(chunk).where(eq(chunk.versionId, job.versionId));
    expect([...new Set(chunks.map((c) => c.page))]).toEqual([1, 2, 3]);
    expect(chunks.filter((c) => c.page === 1).length).toBeGreaterThan(1);
    expect(chunks.find((c) => c.page === 2)?.text).toBe('The second page covers pets.');
    for (const c of chunks) {
      expect(c.tokenCount).toBeLessThanOrEqual(maxTokens);
      expect(c.embedding).toHaveLength(384);
    }
    const [ver] = await db.select().from(version).where(eq(version.id, job.versionId));
    expect(ver?.embeddingModel).toBe(embeddingModel);
    // Seen directly in the database: no HTTP route could show bytes that are gone (ADR 0007).
    expect(
      await db.select().from(versionFile).where(eq(versionFile.versionId, job.versionId)),
    ).toEqual([]);
  });

  it('fails a scanned PDF with a clear reason, and deletes its bytes too', async () => {
    const bob = await signUp();
    const job = await uploadAndGetJob(bob, ['scanned', 'scanned']);

    await processVersion({ db, embedder }, job);

    expect(await onlyDocument(bob)).toMatchObject({
      status: 'failed',
      failureReason: expect.stringMatching(/no text layer/),
    });
    expect(await db.select().from(chunk).where(eq(chunk.versionId, job.versionId))).toEqual([]);
    expect(
      await db.select().from(versionFile).where(eq(versionFile.versionId, job.versionId)),
    ).toEqual([]);
  });

  it('retries a Version whose Processing throws, and fails it after the last attempt', async () => {
    const carol = await signUp();
    const job = await uploadAndGetJob(carol, [['A page about gardens.']]);
    const broken: Embedder = {
      countTokens: embedder.countTokens,
      embed: () => Promise.reject(new Error('model crashed')),
    };

    await expect(
      runProcessingJob({ db, embedder: broken }, { data: job, retryCount: 0, retryLimit: 2 }),
    ).rejects.toThrow('model crashed');
    expect(await onlyDocument(carol)).toMatchObject({ status: 'processing' });

    await expect(
      runProcessingJob({ db, embedder: broken }, { data: job, retryCount: 2, retryLimit: 2 }),
    ).rejects.toThrow('model crashed');
    expect(await onlyDocument(carol)).toMatchObject({
      status: 'failed',
      failureReason: expect.stringMatching(/try uploading it again/),
    });
    expect(
      await db.select().from(versionFile).where(eq(versionFile.versionId, job.versionId)),
    ).toEqual([]);
  });
});
