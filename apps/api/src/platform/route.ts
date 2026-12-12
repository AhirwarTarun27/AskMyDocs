import type { RequestHandler, Router } from 'express';
import type { Endpoint } from '@askmydocs/shared';

/** Mounts the handlers at the endpoint's method and path, as `endpoints` in the shared package lists them. */
export function route(router: Router, { method, path }: Endpoint, ...handlers: RequestHandler[]) {
  if (method === 'GET') router.get(path, ...handlers);
  else router.post(path, ...handlers);
}
