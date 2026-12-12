import { z } from 'zod';
import {
  apiErrorSchema,
  askEventSchema,
  documentResponseSchema,
  type AskEvent,
  type AskRequest,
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

/** Shown for a failure whose body is no ApiError, such as a proxy's HTML error page. */
const apiFailed = 'The request failed. Try again.';

/**
 * What every API call resolves to: the parsed data, no session (401), no answer at all,
 * or a failure with the server's ApiError message. A success whose body breaks the shared
 * contract is a bug, not a result: the call rejects, and the component passes the rejection
 * to useThrowToErrorPage (`src/lib/use-throw-to-error-page.ts`) for error.tsx.
 */
export type ApiResult<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'logged-out' }
  | { kind: 'unreachable' }
  | { kind: 'error'; message: string };

/** GET /health: whether the API, and the database behind it, can be reached. */
export function getHealth(): Promise<ApiResult<HealthResponse>> {
  // A database outage answers 503 with the health body itself.
  return request('/health', healthResponseSchema, {}, [503]);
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

/**
 * POST /ask: streams the Answer's events to `onEvent` as they arrive (see askEventSchema),
 * and resolves once the stream ends, with `ok` or why the Question was not taken.
 */
export async function askQuestion(
  question: string,
  onEvent: (event: AskEvent) => void,
): Promise<ApiResult<null>> {
  const started = await send('/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question } satisfies AskRequest),
  });
  if (started.kind !== 'ok') return started;
  // The events are newline-delimited JSON; a line may arrive split across reads.
  const reader = started.data.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = '';
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    const lines = (buffered + read.value).split('\n');
    buffered = lines.pop()!;
    for (const line of lines) if (line) onEvent(askEventSchema.parse(JSON.parse(line)));
  }
  return { kind: 'ok', data: null };
}

/**
 * The only place the web app calls fetch: always with the session cookie, always parsed.
 * `dataStatuses` lists failure statuses whose body is still `schema`, not an ApiError.
 */
async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
  dataStatuses: number[] = [],
): Promise<ApiResult<T>> {
  const sent = await send(path, init, dataStatuses);
  if (sent.kind !== 'ok') return sent;
  return { kind: 'ok', data: schema.parse(await sent.data.json()) };
}

/** Sends the request and maps every failure to a result; the caller reads the body. */
async function send(
  path: string,
  init: RequestInit,
  dataStatuses: number[] = [],
): Promise<ApiResult<Response>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  } catch {
    return { kind: 'unreachable' };
  }
  if (res.status === 401) return { kind: 'logged-out' };
  if (!res.ok && !dataStatuses.includes(res.status)) {
    const body: unknown = await res.json().catch(() => null);
    return { kind: 'error', message: apiErrorSchema.safeParse(body).data?.error ?? apiFailed };
  }
  return { kind: 'ok', data: res };
}
