import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import type { Express } from 'express';
import request from 'supertest';
import { expect } from 'vitest';
import { workspaceResponseSchema } from '@askmydocs/shared';
import type { Db } from '../platform/db/client';
import { user } from '../platform/db/schema';

export interface TestUser {
  agent: ReturnType<typeof request.agent>;
  email: string;
  cookie: string[];
  userId: string;
}

/**
 * Signs up Users the way the web app does, makes requests as them, and deletes them
 * (and all they own) afterwards.
 */
export function testUsers(app: Express, webOrigin: string) {
  const emails: string[] = [];

  async function signUp(): Promise<TestUser> {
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

  async function deleteAll(db: Db) {
    await db.delete(user).where(inArray(user.email, emails));
  }

  /** Uploads a PDF as the User, through this app or another (one with other limits, say). */
  function upload(user: TestUser, bytes: Buffer, fileName: string, via: Express = app) {
    return request(via)
      .post('/documents')
      .set('Origin', webOrigin)
      .set('Cookie', user.cookie)
      .attach('file', bytes, { filename: fileName, contentType: 'application/pdf' });
  }

  /** The User's workspace, as the web app reads it. */
  async function workspace(user: TestUser) {
    const res = await user.agent.get('/workspace').set('Origin', webOrigin);
    return workspaceResponseSchema.parse(res.body);
  }

  return { signUp, deleteAll, upload, workspace };
}
