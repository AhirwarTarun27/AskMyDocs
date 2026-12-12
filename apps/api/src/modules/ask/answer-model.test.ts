import { describe, expect, it } from 'vitest';
import { groqAnswerModel } from './answer-model';

const prompt = { system: 'rules', user: 'chunks and question' };

/** A streamed chat completion as Groq sends it: server-sent events, then [DONE]. */
function streamed(...texts: string[]) {
  const events = texts.map(
    (content) =>
      `data: ${JSON.stringify({
        id: 'c',
        object: 'chat.completion.chunk',
        created: 0,
        model: 'm',
        choices: [{ index: 0, delta: { content }, finish_reason: null }],
      })}\n\n`,
  );
  return new Response(`${events.join('')}data: [DONE]\n\n`, {
    headers: { 'content-type': 'text/event-stream' },
  });
}

function failing(status: number) {
  return new Response(JSON.stringify({ error: { message: 'no' } }), {
    status,
    headers: { 'content-type': 'application/json', 'retry-after': '0' },
  });
}

/** Fakes Groq's HTTP API: answers per model, and records each request body. */
function fakeGroq(answer: (model: string) => Response) {
  const requests: Record<string, unknown>[] = [];
  const fetch = async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    requests.push(body);
    return answer(String(body.model));
  };
  const model = groqAnswerModel({
    apiKey: 'test',
    model: 'primary',
    backupModel: 'backup',
    fetch: fetch as typeof globalThis.fetch,
  });
  return { model, requests };
}

async function collect(stream: AsyncIterable<string>) {
  let text = '';
  for await (const delta of stream) text += delta;
  return text;
}

describe('groqAnswerModel', () => {
  it('streams the primary model text, without reasoning', async () => {
    const { model, requests } = fakeGroq(() => streamed('Two ', 'years.'));

    expect(await collect(model.stream(prompt))).toBe('Two years.');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      model: 'primary',
      stream: true,
      include_reasoning: false,
      messages: [
        { role: 'system', content: 'rules' },
        { role: 'user', content: 'chunks and question' },
      ],
    });
  });

  it('uses the backup model at once when the primary is rate-limited', async () => {
    const { model, requests } = fakeGroq((m) =>
      m === 'primary' ? failing(429) : streamed('From backup.'),
    );

    expect(await collect(model.stream(prompt))).toBe('From backup.');
    expect(requests.map((r) => r.model)).toEqual(['primary', 'backup']);
  });

  it('does not switch models for other failures', async () => {
    const { model, requests } = fakeGroq(() => failing(400));

    await expect(collect(model.stream(prompt))).rejects.toThrow();
    expect(requests.map((r) => r.model)).toEqual(['primary']);
  });
});
