# apps/api

## Traps

- `cors` with a single string origin always sends that origin in `Access-Control-Allow-Origin`, whatever the request's `Origin`. That is safe (the browser blocks a mismatch); test for "never echoes another origin", not "header absent".
- npm 11 skips esbuild's postinstall (allowScripts). Harmless: the binary ships as `@esbuild/<platform>`.
- `npm audit` flags an old esbuild inside drizzle-kit (dev server advisory). drizzle-kit never starts that server and is dev-only; the suggested fix downgrades drizzle-kit, so leave it.
- secretlint flags any `user:password@` connection URL, even a fake one in a test. A dummy URL only needs host and port (`postgres://127.0.0.1:1/none` is refused without credentials).
