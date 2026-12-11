import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import type { Express } from 'express';
import request from 'supertest';
import { expect } from 'vitest';
import type { Db } from '../db/client';
import { user } from '../db/schema';

/** Signs up Users the way the web app does, and deletes them (and all they own) afterwards. */
export function testUsers(app: Express, webOrigin: string) {
  const emails: string[] = [];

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

  async function deleteAll(db: Db) {
    await db.delete(user).where(inArray(user.email, emails));
  }

  return { signUp, deleteAll };
}

export type TestUser = Awaited<ReturnType<ReturnType<typeof testUsers>['signUp']>>;
