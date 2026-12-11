import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { workspaceResponseSchema } from '@askmydocs/shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { createDocument } from './data/documents';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { session, user } from './db/schema';

const config = loadConfig();
const webOrigin = config.WEB_ORIGIN;
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);
const app = createApp({ pool, config });
const emails: string[] = [];

beforeAll(() => runMigrations(pool));
afterAll(async () => {
  await db.delete(user).where(inArray(user.email, emails));
  await pool.end();
});

/** Signs up a new User in a cookie-keeping agent, the way the web app does. */
async function signUp() {
  const email = `${randomUUID()}@test.example`;
  emails.push(email);
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/sign-up/email')
    .set('Origin', webOrigin)
    .send({ name: 'Test User', email, password: 'correct horse battery' });
  expect(res.status).toBe(200);
  const cookie = res.headers['set-cookie'] as unknown as string[];
  return { agent, email, cookie, userId: res.body.user.id as string };
}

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

    const aliceEmpty = workspaceResponseSchema.parse((await getWorkspace(alice.agent)).body);
    const bobEmpty = workspaceResponseSchema.parse((await getWorkspace(bob.agent)).body);
    expect(aliceEmpty).toEqual({ user: { name: 'Test User', email: alice.email }, documents: [] });
    expect(bobEmpty).toEqual({ user: { name: 'Test User', email: bob.email }, documents: [] });

    await createDocument(db, alice.userId, 'lease.pdf');

    const aliceAfter = workspaceResponseSchema.parse((await getWorkspace(alice.agent)).body);
    const bobAfter = workspaceResponseSchema.parse((await getWorkspace(bob.agent)).body);
    expect(aliceAfter.documents.map((d) => d.name)).toEqual(['lease.pdf']);
    expect(bobAfter.documents).toEqual([]);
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
});
