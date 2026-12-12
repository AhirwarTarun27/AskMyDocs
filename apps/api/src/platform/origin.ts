import type { RequestHandler } from 'express';
import type { ApiError } from '@askmydocs/shared';

const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Refuses a request that changes data unless the web app sent it. The session cookie is
 * SameSite=Lax, which stops other sites but not other origins of the same site (a sibling
 * subdomain, another localhost port), and a multipart upload needs no CORS preflight.
 * Browsers send Origin with every such request, so a missing one is refused too.
 * Better Auth checks its own routes the same way.
 */
export function requireWebOrigin(webOrigin: string): RequestHandler {
  return (req, res, next) => {
    if (safeMethods.includes(req.method) || req.get('Origin') === webOrigin) return next();
    res.status(403).json({ error: 'This request did not come from AskMyDocs.' } satisfies ApiError);
  };
}
