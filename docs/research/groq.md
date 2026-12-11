# Groq

- **Checked:** 2026-12-11, against `groq-sdk` 1.6.0 (npm `latest`) and Groq's live docs (no "last updated" date shown).
- **Sources:** groq-typescript README and `_autodocs/api-reference/stream.md`; console.groq.com/docs/{models,rate-limits,reasoning,structured-outputs}.

## Findings

- **Client.** `import Groq from 'groq-sdk'`; `new Groq({ apiKey, timeout, maxRetries })`. Default timeout 1 minute; default `maxRetries` 2, retrying connection errors, 408, 409, 429 and 5xx with exponential backoff. Both can be overridden per request (second argument of `create`).
- **Streaming.** `client.chat.completions.create({ ..., stream: true })` resolves to a `Stream`, an async iterable of chunks; text is in `chunk.choices[0].delta.content`. `stream.controller.abort()` ends the request and the loop without throwing.
- **Errors.** Non-2xx responses throw subclasses of `Groq.APIError` with `status`, `name`, `headers`: 400 `BadRequestError`, 401 `AuthenticationError`, 429 `RateLimitError`, 5xx `InternalServerError`, no response `APIConnectionError` (timeout: `APIConnectionTimeoutError`).
- **Models (models page).** Production chat models: `openai/gpt-oss-120b` and `openai/gpt-oss-20b`. `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` are still listed as Production but tagged "Enterprise" with "Contact Sales" pricing, so do not rely on them on the free plan. `qwen/qwen3.8-27b` is Preview ("evaluation only").
- **Rate limits.** The rate-limits page shows 30 RPM, 1K RPD, 8K TPM, 200K TPD for gpt-oss-120b and -20b, and calls these Developer-plan base limits; the models page shows other Developer figures (250K TPM, 1K RPM). The free-plan table did not come through. **Unverified:** our free-plan limits; read them in the Groq console (Settings, Limits) or from the response headers below. Limits apply per organization, not per end user.
- **Rate-limit headers.** `retry-after` (seconds) only on a 429. Always present: `x-ratelimit-{limit,remaining,reset}-requests` (per day) and `x-ratelimit-{limit,remaining,reset}-tokens` (per minute).
- **Reasoning.** gpt-oss models return reasoning in a separate `reasoning` field by default; `include_reasoning: false` drops it. `reasoning_format` is not supported on gpt-oss. `reasoning_effort`: `low`, `medium`, `high`.
- **Structured outputs.** `response_format: { type: 'json_schema', json_schema: { ..., strict: true } }` works on gpt-oss-120b and -20b, but "Streaming and tool use are not currently supported with Structured Outputs."

## How we use it

- Primary model `openai/gpt-oss-120b`, backup `openai/gpt-oss-20b` (ADR 0004), both env-configurable. The SDK's own retries are off (`maxRetries: 0`) for the primary, so a 429 falls through to the backup at once instead of waiting.
- Streaming rules out structured outputs, so the model writes plain text in a fixed format: the Answer text with markers, then a citations block of `[Cn] "exact quote"`, where Cn numbers the retrieved Chunk in the prompt. The API streams the Answer text, holds back the citations block, verifies every quote (ADR 0004), then sends the Verified Citations, or the Not-Found Answer when none verify.
- `include_reasoning: false`: reasoning is never shown and must not leak into the stream.

## Gotchas

- An Answer can stream and then be replaced by the Not-Found Answer when no quote verifies. The UI must show the text as unconfirmed until the final event arrives.
- Free-plan token limits (8K TPM if the figures above hold) cap the prompt at about 5 Chunks of about 300 words each, plus the Answer.
