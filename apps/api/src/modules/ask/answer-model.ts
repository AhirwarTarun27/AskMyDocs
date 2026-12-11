import Groq from 'groq-sdk';

export interface Prompt {
  system: string;
  user: string;
}

/** Writes an Answer to a Prompt, as a stream of text. Faked in tests. */
export interface AnswerModel {
  stream(prompt: Prompt): AsyncIterable<string>;
}

export interface GroqOptions {
  apiKey: string;
  model: string;
  /** Used when `model` is rate-limited (ADR 0004). */
  backupModel: string;
  /** Tests fake Groq's HTTP API here. */
  fetch?: typeof globalThis.fetch;
}

/** Groq's chat completions, with the backup model when the first answers 429. */
export function groqAnswerModel({ apiKey, model, backupModel, fetch }: GroqOptions): AnswerModel {
  // The SDK's logger stays off: its messages can hold request content (invariant 6).
  const client = new Groq({ apiKey, fetch, logLevel: 'off' });

  function start(name: string, prompt: Prompt, maxRetries: number) {
    return client.chat.completions.create(
      {
        model: name,
        stream: true,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
        // Quotes must be copied exactly; reasoning is never shown and costs tokens.
        temperature: 0,
        include_reasoning: false,
        reasoning_effort: 'low',
        max_completion_tokens: 1024,
      },
      { maxRetries },
    );
  }

  return {
    async *stream(prompt) {
      let completion;
      try {
        // No retries: a 429 goes straight to the backup instead of waiting.
        completion = await start(model, prompt, 0);
      } catch (err) {
        if (!(err instanceof Groq.RateLimitError)) throw err;
        completion = await start(backupModel, prompt, 1);
      }
      for await (const chunk of completion) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) yield text;
      }
    },
  };
}
