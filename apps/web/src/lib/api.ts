import { z } from 'zod';
import {
  apiErrorSchema,
  type AskEvent,
  type AskRequest,
  type Citation,
  type DocumentResponse,
  type Endpoint,
  endpoints,
  type HealthResponse,
  type WorkspaceResponse,
} from '@askmydocs/shared';

/** Base URL of the Express API. The browser calls it directly (ADR 0010); inlined at build time. Empty counts as unset. */
export const API_URL = z.url().parse(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');

/** Shown when a request to the API gets no answer at all. */
const apiUnreachable = "Can't reach the API. Check that it is running.";

/** Shown for a failure whose body is no ApiError, such as a proxy's HTML error page. */
const apiFailed = 'The request failed. Try again.';

/**
 * What every API call resolves to: the parsed data, no session (401), or a failure with a
 * message the User can read (the server's ApiError, or why no answer came). A success whose
 * body breaks the shared contract is a bug, not a result: the call rejects. Components run
 * calls through useApi (`src/lib/use-api.ts`), which handles the 401 and the rejection.
 */
export type ApiResult<T> =
  { kind: 'ok'; data: T } | { kind: 'logged-out' } | { kind: 'failed'; message: string };

/** GET /health: whether the API, and the database behind it, can be reached. */
export function getHealth(): Promise<ApiResult<HealthResponse>> {
  return request(endpoints.health);
}

/** GET /workspace: the signed-in User and their Documents. */
export function getWorkspace(): Promise<ApiResult<WorkspaceResponse>> {
  return request(endpoints.workspace);
}

/** POST /documents: uploads a PDF as a new Document. */
export function uploadDocument(file: File): Promise<ApiResult<DocumentResponse>> {
  const body = new FormData();
  body.append('file', file);
  return request(endpoints.uploadDocument, { body });
}

/** How a Question ends: the verified Answer, or the Not-Found Answer. */
export type AskOutcome =
  { kind: 'answer'; answer: string; citations: Citation[] } | { kind: 'not-found' };

/**
 * POST /ask: passes the Answer's unconfirmed text to `onDelta` as it streams, and resolves
 * at the stream's final event (see askEventSchema) with how the Question ended. A dropped
 * connection, or a stream that ends without a final event, is a failure.
 */
export async function askQuestion(
  question: string,
  onDelta: (text: string) => void,
): Promise<ApiResult<AskOutcome>> {
  const started = await send(endpoints.ask, {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question } satisfies AskRequest),
  });
  if (started.kind !== 'ok') return started;
  try {
    for await (const event of readEvents(started.data)) {
      switch (event.type) {
        case 'delta':
          onDelta(event.text);
          break;
        case 'answer':
          return {
            kind: 'ok',
            data: { kind: 'answer', answer: event.answer, citations: event.citations },
          };
        case 'not-found':
          return { kind: 'ok', data: { kind: 'not-found' } };
        case 'error':
          return { kind: 'failed', message: event.error };
      }
    }
  } catch (err) {
    if (err instanceof StreamDropped) return { kind: 'failed', message: apiUnreachable };
    throw err;
  }
  return { kind: 'failed', message: answerCutOff };
}

const answerCutOff = 'The Answer was cut off. Try again.';

/** The connection broke while the body was streaming. */
class StreamDropped extends Error {}

/**
 * Parses newline-delimited JSON events as they arrive; a line may be split across reads.
 * A broken connection throws StreamDropped; an event that breaks the contract throws as is.
 */
async function* readEvents(res: Response): AsyncGenerator<AskEvent> {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = '';
  for (;;) {
    const read = await reader.read().catch(() => {
      throw new StreamDropped();
    });
    if (read.done) return;
    const lines = (buffered + read.value).split('\n');
    buffered = lines.pop()!;
    for (const line of lines) if (line) yield endpoints.ask.events.parse(JSON.parse(line));
  }
}

/**
 * Calls the endpoint and parses a success's body with its `response` schema.
 */
async function request<T>(
  endpoint: Endpoint & { response: z.ZodType<T> },
  init: Pick<RequestInit, 'body' | 'headers'> = {},
): Promise<ApiResult<T>> {
  const sent = await send(endpoint, init);
  if (sent.kind !== 'ok') return sent;
  return { kind: 'ok', data: endpoint.response.parse(await sent.data.json()) };
}

/**
 * The only place the web app calls fetch: at the endpoint's method and path, always with the
 * session cookie. Maps every failure to a result; the caller reads the body.
 */
async function send(
  { method, path, dataStatuses = [] }: Endpoint,
  init: Pick<RequestInit, 'body' | 'headers'>,
): Promise<ApiResult<Response>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, method, credentials: 'include' });
  } catch {
    return { kind: 'failed', message: apiUnreachable };
  }
  if (res.status === 401) return { kind: 'logged-out' };
  if (!res.ok && !dataStatuses.includes(res.status)) {
    const body: unknown = await res.json().catch(() => null);
    return { kind: 'failed', message: apiErrorSchema.safeParse(body).data?.error ?? apiFailed };
  }
  return { kind: 'ok', data: res };
}
