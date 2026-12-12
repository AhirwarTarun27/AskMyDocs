# apps/api

## Layout

Grouped by feature. Only `app.ts` (wiring), `server.ts` and `worker.ts` sit in `src/`.

- `src/modules/<feature>/`: one feature's routes, logic, owner-scoped `data.ts` (invariant 1) and tests. Its `index.ts` is its only public surface: other code imports `modules/<feature>`, never a file inside it, so no module reads another's `data.ts`.
- `src/platform/`: what every feature shares: `db/`, auth, session, queue, config, log, pdf, the health route.
- `src/test-support/`: test helpers (fixture PDFs, test Users, a recording queue).
- Routes mount with `route(router, endpoints.<name>, ...handlers)` (`src/platform/route.ts`), so the method and path come from `endpoints` in `packages/shared`, the table the web client calls from. A new endpoint goes in that table first.
- Routes stay thin: they parse the request, call a function that returns a result (see `modules/documents/upload.ts`), and map it to a status code.

## Traps

- `cors` with a single string origin always sends that origin in `Access-Control-Allow-Origin`, whatever the request's `Origin`. That is safe (the browser blocks a mismatch); test for "never echoes another origin", not "header absent".
- Better Auth's origin (CSRF) check covers only its own `/api/auth/*` routes, and SameSite=Lax lets through other origins of the same site. `requireWebOrigin` (`src/platform/origin.ts`) guards every write on `userRoutes`; a test request that writes must set `Origin` to `WEB_ORIGIN`.
- npm 11 skips esbuild's postinstall (allowScripts). Harmless: the binary ships as `@esbuild/<platform>`.
- `npm audit` flags an old esbuild inside drizzle-kit (dev server advisory). drizzle-kit never starts that server and is dev-only; the suggested fix downgrades drizzle-kit, so leave it.
- secretlint flags a connection URL whose password looks real (4+ characters, not equal to the username, not a placeholder such as `password`), even a fake one in a test. A dummy URL only needs host and port: `postgres://127.0.0.1:1/none` is refused without credentials.
- zod's `.default()` applies only to `undefined`, but a `.env` copied from `.env.example` sets empty strings (`z.coerce.number()` turns `''` into 0). `loadConfig` drops empty values first; keep that when adding variables.
- Drizzle's `DrizzleQueryError` message includes the query's parameter values, i.e. Document text. Log `err.name` and ids only, never `err.message` or the error object (invariant 6). The same goes for what a pg-boss handler throws (stored in `pgboss.job.output`) and for Express's default error handler (prints the stack): `app.ts` has its own.
- Run the tests with `npm test -w @askmydocs/api`, never `npx vitest --root apps/api` from the repo root: `vitest.config.ts` loads `.env` from `'../..'` relative to the current folder, so from the root it finds none and every database test fails to connect.
- multer decodes file names as latin1 by default, so a browser's UTF-8 name (`résumé.pdf`) arrives garbled. Set `defParamCharset: 'utf8'` (`src/modules/documents/receive-file.ts`).
