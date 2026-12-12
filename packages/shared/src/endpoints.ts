import type { z } from 'zod';
import { askEventSchema, askRequestSchema } from './ask';
import { documentResponseSchema } from './documents';
import { healthResponseSchema } from './health';
import { workspaceResponseSchema } from './workspace';

/** One API endpoint: where it is, and the schemas of what goes in and comes out. */
export interface Endpoint {
  method: 'GET' | 'POST';
  /** Express route syntax: `:name` is a path parameter. */
  path: string;
  /** JSON body of the request, if it takes one. */
  request?: z.ZodType;
  /** Body of a success, or of a status in `dataStatuses`. */
  response?: z.ZodType;
  /** Failure statuses whose body is still `response`, not an ApiError. */
  dataStatuses?: readonly number[];
  /** For a streamed response: one newline-delimited JSON event per line. */
  events?: z.ZodType;
}

/**
 * Every API endpoint, described once: the API mounts each route at its method and path, and
 * the web client calls it there and parses what comes back with its schemas.
 */
export const endpoints = {
  health: {
    method: 'GET',
    path: '/health',
    response: healthResponseSchema,
    // A database outage answers 503 with the health body itself.
    dataStatuses: [503],
  },
  workspace: { method: 'GET', path: '/workspace', response: workspaceResponseSchema },
  uploadDocument: { method: 'POST', path: '/documents', response: documentResponseSchema },
  getDocument: { method: 'GET', path: '/documents/:id', response: documentResponseSchema },
  ask: { method: 'POST', path: '/ask', request: askRequestSchema, events: askEventSchema },
} as const satisfies Record<string, Endpoint>;
