import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type AskEvent, askEventSchema } from '@askmydocs/shared';
import { createApp } from '../../app';
import { loadConfig } from '../../platform/config';
import { createDb } from '../../platform/db/client';
import { runMigrations } from '../../platform/db/migrate';
import { chunk, version } from '../../platform/db/schema';
import { makePdf } from '../../test-support/pdf';
import { recordingQueue } from '../../test-support/queue';
import { type TestUser, testUsers } from '../../test-support/users';
import { loadEmbedder, runProcessingJob } from '../processing';
import { citationsHeading } from './answer-format';
import type { AnswerModel, Prompt } from './answer-model';
import { retrieveChunks } from './data';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const { queue, jobs } = recordingQueue();

/** Groq, faked: records each Prompt and answers with whatever the test set in `reply`. */
const prompts: Prompt[] = [];
let reply = (): string[] => {
  throw new Error('This test did not expect the model to be called.');
};
const answerModel: AnswerModel = {
  async *stream(prompt) {
    prompts.push(prompt);
    yield* reply();
  },
};

const app = createApp({ pool, config, queue, answerModel, loadEmbedder });
const { signUp, deleteAll, upload } = testUsers(app, webOrigin);

beforeAll(async () => {
  await runMigrations(pool);
  await loadEmbedder();
}, 120_000);
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

const warranty = 'The warranty covers parts and labour for two years from the date of purchase.';
const damage = 'It does not cover accidental damage or water damage.';
const question = 'How long does the warranty last?';

/** Uploads a one-page PDF and, unless told not to, processes it to Ready as the worker would. */
async function uploadDocument(user: TestUser, lines: string[], { process = true } = {}) {
  const res = await upload(user, makePdf([lines]), 'warranty.pdf');
  expect(res.status).toBe(201);
  const job = jobs.at(-1)!;
  if (process) {
    const embedder = await loadEmbedder();
    await runProcessingJob({ db, embedder }, { data: job, retryCount: 0, retryLimit: 2 });
  }
  return res.body.document.id as number;
}

/** Asks as the User and returns the streamed events. */
async function ask(user: TestUser, text: string) {
  const res = await request(app)
    .post('/ask')
    .set('Origin', webOrigin)
    .set('Cookie', user.cookie)
    .send({ question: text });
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toMatch(/application\/x-ndjson/);
  return res.text
    .split('\n')
    .filter(Boolean)
    .map((line) => askEventSchema.parse(JSON.parse(line)));
}

function streamedText(events: AskEvent[]) {
  return events.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('');
}

/** Resets the fake model and makes it answer with `answer`, in small pieces. */
function modelAnswers(answer: string) {
  prompts.length = 0;
  reply = () => answer.match(/.{1,7}/gs) ?? [];
}

function modelMustNotBeCalled() {
  prompts.length = 0;
  reply = () => {
    throw new Error('The model was called.');
  };
}

describe('POST /ask', () => {
  it('streams an Answer with Verified Citations: Document, page and quote', async () => {
    const alice = await signUp();
    const documentId = await uploadDocument(alice, [warranty, damage]);
    modelAnswers(`Two years [C1].\n${citationsHeading}\n[C1] "${warranty}"`);

    const events = await ask(alice, question);

    expect(streamedText(events)).toBe('Two years [C1].\n');
    expect(events.at(-1)).toEqual({
      type: 'answer',
      answer: 'Two years [C1].',
      citations: [
        { marker: 1, documentId, documentName: 'warranty.pdf', page: 1, quote: warranty },
      ],
    });
    expect(prompts[0]?.user).toContain(warranty);
    expect(prompts[0]?.user).toContain(question);
  });

  it('drops an unverified quote and keeps the verified one', async () => {
    const bob = await signUp();
    await uploadDocument(bob, [warranty, damage]);
    modelAnswers(
      `Two years [C1], and drops are covered [C1].\n${citationsHeading}\n` +
        `[C1] "${warranty}"\n[C1] "Drops are covered."`,
    );

    const final = (await ask(bob, question)).at(-1);

    expect(final?.type === 'answer' && final.citations.map((c) => c.quote)).toEqual([warranty]);
  });

  it('gives the Not-Found Answer when no quote verifies', async () => {
    const carol = await signUp();
    await uploadDocument(carol, [warranty, damage]);
    modelAnswers(`Three years [C1].\n${citationsHeading}\n[C1] "The warranty lasts three years."`);

    expect((await ask(carol, question)).at(-1)).toEqual({ type: 'not-found' });
  });

  it('gives the Not-Found Answer without calling the model when nothing is relevant', async () => {
    const dave = await signUp();
    await uploadDocument(dave, [warranty, damage]);
    modelMustNotBeCalled();

    expect(await ask(dave, 'Who won the football world cup in 2018?')).toEqual([
      { type: 'not-found' },
    ]);
    expect(prompts).toEqual([]);
  });

  it("never retrieves another User's Chunks", async () => {
    const erin = await signUp();
    await uploadDocument(erin, [warranty, damage]);
    const frank = await signUp();
    modelMustNotBeCalled();

    expect(await ask(frank, question)).toEqual([{ type: 'not-found' }]);
    expect(prompts).toEqual([]);
  });

  it("finds the User's Chunks even when another User's closer Chunks crowd the index", async () => {
    const heidi = await signUp();
    const heidisDocument = await uploadDocument(heidi, [warranty]);
    const ivan = await signUp();
    const ivansDocument = await uploadDocument(ivan, [warranty, damage]);
    const [ivansVersion] = await db
      .select({ id: version.id })
      .from(version)
      .where(eq(version.documentId, ivansDocument));
    const ivansChunks = await db.select().from(chunk).where(eq(chunk.versionId, ivansVersion!.id));
    // Many near-copies of Ivan's Chunks (identical vectors would tangle the index graph):
    // the index's nearest candidates are all his.
    await db.insert(chunk).values(
      Array.from({ length: 300 }, (_, i) =>
        ivansChunks.map(({ id: _id, ...c }) => ({
          ...c,
          position: 1000 + i * 10 + c.position,
          embedding: c.embedding.map((x) => x + (Math.random() - 0.5) * 1e-3),
        })),
      ).flat(),
    );
    // A big table makes Postgres use the HNSW index; a test table is small, so force it. This
    // passes only while iterative scans are on (pgvector 1.0 default, docs/research/drizzle-pgvector.md).
    const indexPool = new Pool({
      connectionString: config.DATABASE_URL,
      options: '-c enable_seqscan=off -c enable_sort=off',
    });
    try {
      const found = await retrieveChunks(
        createDb(indexPool),
        heidi.userId,
        ivansChunks[0]!.embedding,
        20,
      );
      expect(found.map((c) => c.documentId)).toContain(heidisDocument);
    } finally {
      await indexPool.end();
    }
  });

  it('never answers from a Version that is not Ready', async () => {
    const grace = await signUp();
    await uploadDocument(grace, [warranty, damage], { process: false });
    modelMustNotBeCalled();

    expect(await ask(grace, question)).toEqual([{ type: 'not-found' }]);
  });

  // The states below cannot be reached over HTTP yet (new Versions come in phase 2), so the
  // tests set them in the database: a Version with Chunks that is not Ready, and a Document
  // whose Latest Version is still Queued while an older one is Ready (ADR 0006).
  it('never answers from a Version with Chunks that is not Ready', async () => {
    const judy = await signUp();
    await uploadDocument(judy, [warranty, damage]);
    await db
      .update(version)
      .set({ status: 'processing' })
      .where(eq(version.id, jobs.at(-1)!.versionId));
    modelMustNotBeCalled();

    expect(await ask(judy, question)).toEqual([{ type: 'not-found' }]);
  });

  it('answers nothing from a Document whose Latest Version is not Ready yet', async () => {
    const ken = await signUp();
    const documentId = await uploadDocument(ken, [warranty, damage]);
    await db.insert(version).values({ documentId, fileName: 'v2.pdf', sizeBytes: 1, pageCount: 1 });
    modelMustNotBeCalled();

    expect(await ask(ken, question)).toEqual([{ type: 'not-found' }]);
  });

  it('keeps the Question and Document text out of the logs when the model fails', async () => {
    const heidi = await signUp();
    await uploadDocument(heidi, [warranty, damage]);
    prompts.length = 0;
    reply = () => {
      throw new Error(`Groq said no to: ${question} ${warranty}`);
    };
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    const events = await ask(heidi, question);

    expect(events.at(-1)).toMatchObject({ type: 'error' });
    const logs = logged.mock.calls.flat().join(' ');
    logged.mockRestore();
    expect(logs).toMatch(/POST \/ask threw/);
    expect(logs).not.toContain(question);
    expect(logs).not.toContain(warranty);
  });

  it('refuses an empty or overlong Question', async () => {
    const ivan = await signUp();
    for (const text of ['   ', 'x'.repeat(1001)]) {
      const res = await request(app)
        .post('/ask')
        .set('Origin', webOrigin)
        .set('Cookie', ivan.cookie)
        .send({ question: text });
      expect(res.status).toBe(400);
    }
  });

  it('requires a session', async () => {
    const res = await request(app).post('/ask').set('Origin', webOrigin).send({ question });
    expect(res.status).toBe(401);
  });
});
