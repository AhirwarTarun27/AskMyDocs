import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AskEvent, WorkspaceResponse } from '@askmydocs/shared';
import { API_URL, askQuestion, getHealth, getWorkspace, uploadDocument } from './api';

const workspace: WorkspaceResponse = {
  user: { name: 'Ada', email: 'ada@example.com' },
  documents: [],
};

/** Answers every fetch with `respond`, and records the calls. */
function stubFetch(respond: () => Response | Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => respond());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** A streamed body that arrives in the given pieces. */
function streamed(pieces: string[]) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(encoder.encode(piece));
        controller.close();
      },
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('calling the API', () => {
  it('sends the session cookie to the API URL and parses the body', async () => {
    const fetch = stubFetch(() => json(workspace));

    expect(await getWorkspace()).toEqual({ kind: 'ok', data: workspace });
    expect(fetch).toHaveBeenCalledWith(
      `${API_URL}/workspace`,
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('uploads the PDF as the form field `file` with POST /documents', async () => {
    const document = {
      id: 1,
      name: 'lease.pdf',
      status: 'queued',
      failureReason: null,
      pageCount: 3,
      createdAt: '2026-12-12T09:00:00.000Z',
    } as const;
    const fetch = stubFetch(() => json({ document }, 201));
    const file = new File(['%PDF-1.7'], 'lease.pdf', { type: 'application/pdf' });

    expect(await uploadDocument(file)).toEqual({ kind: 'ok', data: { document } });
    const [url, init] = fetch.mock.calls[0]!;
    expect([url, init?.method]).toEqual([`${API_URL}/documents`, 'POST']);
    expect((init?.body as FormData).get('file')).toBeInstanceOf(File);
  });

  it('reports a 401 as logged out', async () => {
    stubFetch(() => json({ error: 'Log in to continue.' }, 401));

    expect(await getWorkspace()).toEqual({ kind: 'logged-out' });
  });

  it('reports a network failure as unreachable', async () => {
    stubFetch(() => Promise.reject(new TypeError('fetch failed')));

    expect(await getWorkspace()).toEqual({
      kind: 'failed',
      message: "Can't reach the API. Check that it is running.",
    });
  });

  it("passes on the server's ApiError message", async () => {
    stubFetch(() => json({ error: 'No such Document.' }, 404));

    expect(await getWorkspace()).toEqual({ kind: 'failed', message: 'No such Document.' });
  });

  it('gives a plain message for a failure whose body is no ApiError', async () => {
    stubFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));

    expect(await getWorkspace()).toEqual({
      kind: 'failed',
      message: 'The request failed. Try again.',
    });
  });

  it('rejects a success whose body breaks the shared contract', async () => {
    stubFetch(() => json({ user: { name: 'Ada' } }));

    await expect(getWorkspace()).rejects.toThrow();
  });

  it('reads the health body from a 503 as data', async () => {
    stubFetch(() => json({ status: 'error', database: 'unreachable' }, 503));

    expect(await getHealth()).toEqual({
      kind: 'ok',
      data: { status: 'error', database: 'unreachable' },
    });
  });
});

describe('asking a Question', () => {
  const citation = { marker: 1, documentId: 7, documentName: 'lease.pdf', page: 2, quote: 'Yes.' };
  const ndjson = (...events: AskEvent[]) => events.map((e) => `${JSON.stringify(e)}\n`).join('');

  /** Asks, collecting the streamed text. */
  async function ask() {
    const deltas: string[] = [];
    const result = await askQuestion('Is it covered?', (text) => deltas.push(text));
    return { result, deltas };
  }

  it('streams the text, then resolves to the verified Answer, even with lines split across reads', async () => {
    const body = ndjson(
      { type: 'delta', text: 'Yes ' },
      { type: 'delta', text: '[C1].' },
      { type: 'answer', answer: 'Yes [C1].', citations: [citation] },
    );
    stubFetch(() => streamed([body.slice(0, 10), body.slice(10, 50), body.slice(50)]));

    expect(await ask()).toEqual({
      deltas: ['Yes ', '[C1].'],
      result: { kind: 'ok', data: { kind: 'answer', answer: 'Yes [C1].', citations: [citation] } },
    });
  });

  it('resolves to the Not-Found Answer', async () => {
    stubFetch(() => streamed([ndjson({ type: 'delta', text: 'Maybe' }, { type: 'not-found' })]));

    expect((await ask()).result).toEqual({ kind: 'ok', data: { kind: 'not-found' } });
  });

  it("passes on the server's error event as a failure", async () => {
    stubFetch(() => streamed([ndjson({ type: 'error', error: 'Answers are unavailable.' })]));

    expect((await ask()).result).toEqual({ kind: 'failed', message: 'Answers are unavailable.' });
  });

  it('reports a connection dropped mid-Answer as a failure, not a rejection', async () => {
    // The first read gets a delta; the connection breaks on the next.
    const pieces = [ndjson({ type: 'delta', text: 'Yes' })];
    stubFetch(
      () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              const piece = pieces.shift();
              if (piece) controller.enqueue(new TextEncoder().encode(piece));
              else controller.error(new TypeError('network error'));
            },
          }),
        ),
    );

    expect(await ask()).toEqual({
      deltas: ['Yes'],
      result: { kind: 'failed', message: "Can't reach the API. Check that it is running." },
    });
  });

  it('reports a stream that ends without its final event as a failure', async () => {
    stubFetch(() => streamed([ndjson({ type: 'delta', text: 'Yes' })]));

    expect((await ask()).result).toEqual({
      kind: 'failed',
      message: 'The Answer was cut off. Try again.',
    });
  });

  it('rejects an event that breaks the shared contract', async () => {
    stubFetch(() => streamed(['{"type":"answer"}\n']));

    await expect(ask()).rejects.toThrow();
  });
});
