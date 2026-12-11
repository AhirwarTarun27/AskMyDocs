import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Db } from './db/client';
import * as schema from './db/schema';

export interface AuthDeps {
  db: Db;
  secret: string;
  /** The API's own URL, as the browser sees it. */
  baseURL: string;
  /** The web app's origin: the only other origin allowed to call auth endpoints. */
  webOrigin: string;
}

/**
 * Email-and-password sign-up with database sessions (ADR 0005). The cookie cache stays off
 * (the default), so deleting a session row ends access on the very next request.
 */
export function createAuth({ db, secret, baseURL, webOrigin }: AuthDeps) {
  return betterAuth({
    secret,
    baseURL,
    trustedOrigins: [webOrigin],
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    emailAndPassword: { enabled: true },
    // The production default, set explicitly: Better Auth skips the origin (CSRF) check when it
    // detects a test run, and the tests must exercise what production runs.
    advanced: { disableOriginCheck: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
