import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AskEvent, WorkspaceResponse } from '@askmydocs/shared';
import { API_URL, askQuestion, getHealth, getWorkspace } from './api';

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
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('reports a 401 as logged out', async () => {
    stubFetch(() => json({ error: 'Log in to continue.' }, 401));

    expect(await getWorkspace()).toEqual({ kind: 'logged-out' });
  });

  it('reports a network failure as unreachable', async () => {
    stubFetch(() => Promise.reject(new TypeError('fetch failed')));

    expect(await getWorkspace()).toEqual({ kind: 'unreachable' });
  });

  it("passes on the server's ApiError message", async () => {
    stubFetch(() => json({ error: 'No such Document.' }, 404));

    expect(await getWorkspace()).toEqual({ kind: 'error', message: 'No such Document.' });
  });

  it('gives a plain message for a failure whose body is no ApiError', async () => {
    stubFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));

    expect(await getWorkspace()).toEqual({
      kind: 'error',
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
  it('passes on each event, even when a line arrives split across reads', async () => {
    const answer: AskEvent = { type: 'answer', answer: 'Yes [C1].', citations: [] };
    const lines = `${JSON.stringify({ type: 'delta', text: 'Yes' })}\n${JSON.stringify(answer)}\n`;
    stubFetch(() => streamed([lines.slice(0, 10), lines.slice(10, 40), lines.slice(40)]));
    const events: AskEvent[] = [];

    expect(await askQuestion('Is it covered?', (e) => events.push(e))).toEqual({
      kind: 'ok',
      data: null,
    });
    expect(events).toEqual([{ type: 'delta', text: 'Yes' }, answer]);
  });
});
