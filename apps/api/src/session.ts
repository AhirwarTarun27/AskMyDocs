import { fromNodeHeaders } from 'better-auth/node';
import type { RequestHandler } from 'express';
import type { ApiError } from '@askmydocs/shared';
import type { Auth } from './auth';

declare module 'express-serve-static-core' {
  interface Locals {
    /** The signed-in User, set by requireSession. */
    user: { id: string; name: string; email: string };
  }
}

/** Refuses requests without a live session; otherwise puts the User on res.locals. */
export function requireSession(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      res.status(401).json({ error: 'Log in to continue.' } satisfies ApiError);
      return;
    }
    const { id, name, email } = session.user;
    res.locals.user = { id, name, email };
    next();
  };
}
