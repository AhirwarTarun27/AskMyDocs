# pg-boss

- **Checked:** 2026-12-11, against pg-boss 12.41.0 (npm `latest`), Postgres 17 with pg 8.23.1.
- **Sources:** pg-boss README, `docs/api/{constructor,queues,jobs,workers,ops}.md`, `docs/introduction.md`, `src/types.ts`, `src/plans.ts`; npm registry.

## Findings

- **Install.** `pg-boss` needs Node `>=22.12.0` and depends on `pg ^8.23.1` (the version we already use). Import is a named export: `import { PgBoss } from 'pg-boss'`.
- **Setup.** `new PgBoss({ connectionString })` (also takes `schema`, default `pgboss`, and pool `max`, default 10). `await boss.start()` creates its own schema with plain DDL: no extension needed, Postgres 13+ (uses core `gen_random_uuid()`). Always attach `boss.on('error', ...)`.
- **Queues must exist before use.** `await boss.createQueue(name, { retryLimit, retryDelay, retryBackoff, deadLetter, policy })`. Retry settings can live on the queue or on each `send`.
- **Send.** `await boss.send(name, data, options)` returns the job id. Options include `retryLimit`, `retryDelay`, `retryBackoff`, `expireInSeconds` (default 15 minutes: how long a job may stay `active` before it is retried or failed), `singletonKey`, `startAfter`.
- **Work.** `await boss.work(name, options, handler)`. The handler receives an **array** of jobs (`async ([job]) => ...`); `batchSize` defaults to 1. Returning completes the job; throwing sends it to `retry`, then `failed` once retries run out. `includeMetadata: true` gives `JobWithMetadata` with `retryCount` and `retryLimit`, so the handler can tell its last attempt.
- **States.** `created` → `active` → `completed`, or `retry` → `failed`; also `cancelled`. Finished jobs are kept until the queue's retention removes them.
- **Stop.** `await boss.stop()` waits for active jobs (default timeout 30 s) and closes the pool. `stop({ close: false })` keeps `send()` working.

## How we use it

- The API only sends; the worker (`npm run worker`) calls `work`. Both call `start()` (idempotent schema setup).
- Job data holds ids only (`{ userId, versionId }`), never Document text: jobs live in a table we do not purge with the Document.
- So do errors: when the handler throws, pg-boss serializes the error (message and stack) into the job's `output` column (`fail()` in `dist/manager.js`). A Drizzle error's message holds query values, so the handler throws a fresh error naming only the original's type.
- Our own Version Status is the source of truth for the UI, not pg-boss job state. A permanent failure (no text layer, too many pages) sets the Version to Failed and **returns** so the job is not retried. Unexpected errors throw; on the last attempt (`retryCount >= retryLimit`) the handler sets Failed before rethrowing.
- Tests call our job handler function directly with a version id; they do not need pg-boss running.

## Gotchas

- pg-boss's schema is outside Drizzle. drizzle-kit only looks at `public` by default, so it will not try to drop `pgboss` tables; keep it that way.
- `expireInSeconds` defaults to 15 minutes. A 100-page PDF on a 0.1-CPU host may take longer; pass it on `send` once ADR 0010's measurement is in.
- Handler receives an array even with `batchSize` 1. Destructure `[job]`.
- `createQueue` does nothing when the queue exists (`ON CONFLICT DO NOTHING`), so changed `retryLimit` or `retryDelay` never reach an existing queue. Use `updateQueue` for that.
- `boss.work<Data>(name, { includeMetadata: true }, ...)` with an explicit type argument loses the metadata typing (the options type falls back to the default). Type the handler parameter instead: `async ([job]: JobWithMetadata<Data>[]) => ...`.
