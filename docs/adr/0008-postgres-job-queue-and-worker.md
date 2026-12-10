# Processing runs in a separate worker fed by a Postgres job queue

An upload enqueues a job with pg-boss, a queue stored in our own Postgres. A separate worker process (same codebase, different entry point) extracts text, cuts Chunks and computes Embeddings. Jobs survive restarts and are retried, and CPU-heavy Processing never slows down the API that serves chat.

## Considered Options

- A background task inside the API process: lost on restart, and competes with requests for CPU.
- BullMQ: needs Redis, a second service to run and host for free.
