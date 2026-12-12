import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiErrorSchema } from '@askmydocs/shared';
import { createApp } from '../../app';
import { loadConfig } from '../../platform/config';
import { recordingQueue } from '../../test-support/queue';
import { createDb } from '../../platform/db/client';
import { runMigrations } from '../../platform/db/migrate';
import { session } from '../../platform/db/schema';
import { makePdf } from '../../test-support/pdf';
import { testUsers } from '../../test-support/users';
import { noAsk } from '../../test-support/ask';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const app = createApp({ pool, config, queue: recordingQueue().queue, ...noAsk });
const { signUp, deleteAll, upload, workspace } = testUsers(app, webOrigin);

beforeAll(() => runMigrations(pool));
afterAll(async () => {
  await deleteAll(db);
  await pool.end();
});

function getWorkspace(agent: ReturnType<typeof request.agent>) {
  return agent.get('/workspace').set('Origin', webOrigin);
}

describe('GET /workspace', () => {
  it('refuses a request without a session', async () => {
    const res = await request(app).get('/workspace').set('Origin', webOrigin);

    expect(res.status).toBe(401);
  });

  it('shows each User only their own workspace', async () => {
    const alice = await signUp();
    const bob = await signUp();

    expect(await workspace(alice)).toEqual({
      user: { name: 'Test User', email: alice.email },
      documents: [],
    });
    expect(await workspace(bob)).toEqual({
      user: { name: 'Test User', email: bob.email },
      documents: [],
    });

    await upload(alice, makePdf([['Hello.']]), 'lease.pdf');

    expect((await workspace(alice)).documents.map((d) => d.name)).toEqual(['lease.pdf']);
    expect((await workspace(bob)).documents).toEqual([]);
  });

  it('ends access at once on log out: the session row is gone', async () => {
    const carol = await signUp();
    expect((await getWorkspace(carol.agent)).status).toBe(200);

    const out = await carol.agent.post('/api/auth/sign-out').set('Origin', webOrigin);

    expect(out.status).toBe(200);
    expect(await db.select().from(session).where(eq(session.userId, carol.userId))).toEqual([]);
    // Replay the old cookie, as a stolen or cached copy would be: the session must be dead.
    const replay = await request(app)
      .get('/workspace')
      .set('Origin', webOrigin)
      .set('Cookie', carol.cookie);
    expect(replay.status).toBe(401);
  });
});

describe('cross-site requests', () => {
  it('refuses a log out sent from another site, and the session stays alive', async () => {
    const dave = await signUp();

    const forged = await dave.agent
      .post('/api/auth/sign-out')
      .set('Origin', 'https://evil.example');

    expect(forged.status).toBe(403);
    expect((await getWorkspace(dave.agent)).status).toBe(200);
  });

  // A multipart POST is a CORS "simple" request: the browser sends it with the cookie and no
  // preflight, so only the API's own Origin check stops another site uploading as the User.
  it('refuses an upload sent from another site, or with no Origin, and stores nothing', async () => {
    const erin = await signUp();

    for (const origin of ['https://evil.example', undefined]) {
      const sent = request(app).post('/documents').set('Cookie', erin.cookie);
      if (origin) sent.set('Origin', origin);
      const res = await sent.attach('file', makePdf([['Forged.']]), {
        filename: 'forged.pdf',
        contentType: 'application/pdf',
      });

      expect(res.status).toBe(403);
      expect(apiErrorSchema.parse(res.body).error).toBeTruthy();
    }
    expect((await workspace(erin)).documents).toEqual([]);
  });

  it('refuses a Question sent from another site', async () => {
    const frank = await signUp();

    const res = await request(app)
      .post('/ask')
      .set('Origin', 'https://evil.example')
      .set('Cookie', frank.cookie)
      .send({ question: 'What is in my Documents?' });

    expect(res.status).toBe(403);
  });
});
