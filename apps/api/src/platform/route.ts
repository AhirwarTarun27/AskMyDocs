import type { RequestHandler, Router } from 'express';
import type { Endpoint } from '@askmydocs/shared';

/** Mounts the handlers at the endpoint's method and path, as `endpoints` in the shared package lists them. */
export function route(router: Router, { method, path }: Endpoint, ...handlers: RequestHandler[]) {
  router[verbs[method]](path, ...handlers);
}

// A method added to Endpoint fails to compile here until it is mapped.
const verbs = { GET: 'get', POST: 'post' } as const satisfies Record<
  Endpoint['method'],
  keyof Router
>;
