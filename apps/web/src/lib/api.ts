import { z } from 'zod';
import {
  apiErrorSchema,
  documentResponseSchema,
  healthResponseSchema,
  workspaceResponseSchema,
  type DocumentResponse,
  type HealthResponse,
  type WorkspaceResponse,
} from '@askmydocs/shared';

/** Base URL of the Express API. The browser calls it directly (ADR 0010); inlined at build time. Empty counts as unset. */
export const API_URL = z.url().parse(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');

/** Shown when a request to the API gets no answer at all. */
export const apiUnreachable = "Can't reach the API. Check that it is running.";

/**
 * What every API call resolves to: the parsed data, no session (401), no answer at all,
 * or the server's ApiError message. A response that breaks the shared contract is a bug,
 * not a result: the call rejects, and the component rethrows it during render for error.tsx.
 */
export type ApiResult<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'logged-out' }
  | { kind: 'unreachable' }
  | { kind: 'error'; message: string };

/** GET /health: whether the API, and the database behind it, can be reached. */
export function getHealth(): Promise<ApiResult<HealthResponse>> {
  return request('/health', healthResponseSchema);
}

/** GET /workspace: the signed-in User and their Documents. */
export function getWorkspace(): Promise<ApiResult<WorkspaceResponse>> {
  return request('/workspace', workspaceResponseSchema);
}

/** POST /documents: uploads a PDF as a new Document. */
export function uploadDocument(file: File): Promise<ApiResult<DocumentResponse>> {
  const body = new FormData();
  body.append('file', file);
  return request('/documents', documentResponseSchema, { method: 'POST', body });
}

/** The only place the web app calls fetch: always with the session cookie, always parsed. */
async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  } catch {
    return { kind: 'unreachable' };
  }
  if (res.status === 401) return { kind: 'logged-out' };
  const body: unknown = await res.json();
  const refusal = res.ok ? undefined : apiErrorSchema.safeParse(body).data;
  if (refusal) return { kind: 'error', message: refusal.error };
  // GET /health answers 503 with its own schema, so a failure body that is no ApiError is parsed too.
  return { kind: 'ok', data: schema.parse(body) };
}
