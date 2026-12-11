# apps/api

## Traps

- `cors` with a single string origin always sends that origin in `Access-Control-Allow-Origin`, whatever the request's `Origin`. That is safe (the browser blocks a mismatch); test for "never echoes another origin", not "header absent".
- npm 11 skips esbuild's postinstall (allowScripts). Harmless: the binary ships as `@esbuild/<platform>`.
- `npm audit` flags an old esbuild inside drizzle-kit (dev server advisory). drizzle-kit never starts that server and is dev-only; the suggested fix downgrades drizzle-kit, so leave it.
- secretlint flags a connection URL whose password looks real (4+ characters, not equal to the username, not a placeholder such as `password`), even a fake one in a test. A dummy URL only needs host and port: `postgres://127.0.0.1:1/none` is refused without credentials.
- zod's `.default()` applies only to `undefined`, but a `.env` copied from `.env.example` sets empty strings (`z.coerce.number()` turns `''` into 0). `loadConfig` drops empty values first; keep that when adding variables.
- Drizzle's `DrizzleQueryError` message includes the query's parameter values, i.e. Document text. Log `err.name` and ids only, never `err.message` or the error object (invariant 6). The same goes for what a pg-boss handler throws (stored in `pgboss.job.output`) and for Express's default error handler (prints the stack): `app.ts` has its own.
- multer decodes file names as latin1 by default, so a browser's UTF-8 name (`résumé.pdf`) arrives garbled. Set `defParamCharset: 'utf8'` (`src/upload.ts`).
