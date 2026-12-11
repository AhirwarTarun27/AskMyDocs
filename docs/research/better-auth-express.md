# Better Auth with Express and Drizzle

- **Checked:** 2026-12-11, against better-auth 1.7.30, express 5.3, drizzle-orm 0.45.4.
- **Sources:** Better Auth docs (better-auth.com/docs), its source in `node_modules/better-auth/dist`, the npm registry. Each finding names its own.

## Findings

- **Package.** One package, `better-auth`, for server and client. It depends on `@better-auth/drizzle-adapter` and re-exports it as `better-auth/adapters/drizzle`. Peer range covers drizzle-orm `^0.45.2`. (npm registry: `npm view better-auth dependencies exports peerDependencies`)
- **CLI.** The CLI is now the `auth` package: `npx auth@<version> generate` writes the Drizzle schema for the user, session, account and verification tables. The old `@better-auth/cli` is stuck at 1.4 and is being deprecated. (docs: concepts/cli; 1.5 release blog)
- **Adapter.** `drizzleAdapter(db, { provider: 'pg', schema })`. Column names are snake_case unless `camelCase: true`. (docs: adapters/drizzle; source: `drizzle-adapter.ts` config interface)
- **Express.** Mount `toNodeHandler(auth)` (from `better-auth/node`) on `app.all('/api/auth/*splat', ...)` (Express 5 named wildcard), **before** `express.json()`: a body parser consumes the stream first. `GET /api/auth/ok` answers when it works. (docs: integrations/express)
- **Session in a route.** `await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` returns `{ session, user }` or `null`. (docs: integrations/express)
- **Email and password.** `emailAndPassword: { enabled: true }`. Password length 8 to 128 by default. Sign-up signs in at once unless `autoSignIn: false`. Endpoints: `POST /api/auth/sign-up/email`, `/sign-in/email`, `/sign-out`. (docs: reference/options; source: `api/routes/sign-up.mjs`)
- **Sessions are database rows.** Defaults: `expiresIn` 7 days, `updateAge` 1 day. `cookieCache` is off by default; keep it off, or a revoked session keeps working until the cache expires. Sign-out deletes the session row. (docs: concepts/session-management; source: `api/routes/sign-out.mjs`)
- **Cookie.** `better-auth.session_token`, `HttpOnly`, `SameSite=Lax`, `Path=/`; `Secure` (and a `__Secure-` prefix) when the base URL is https. (source: `cookies/index.mjs`)
- **Secret.** `secret` option, else `BETTER_AUTH_SECRET`. The built-in default secret throws in production; under 32 characters only warns. Generate with `openssl rand -base64 32`. (source: `context/create-context.mjs`)
- **Base URL and origins.** Set `baseURL` explicitly (else `BETTER_AUTH_URL`, else inferred from the request, which the docs advise against). Only the base URL is trusted by default: add the web app's origin to `trustedOrigins`, or its requests are refused. (docs: reference/options)
- **Telemetry** is opt-in (`telemetry.enabled` or `BETTER_AUTH_TELEMETRY`), and never runs in tests. (source: `@better-auth/telemetry/dist/index.mjs`)
- **Client.** `createAuthClient({ baseURL })` from `better-auth/react`, with the API's URL when the API is on another origin. It sends `credentials: 'include'` itself; other `fetch` calls to the API must set it. (docs: concepts/client; source: `client/config.mjs`)

## Gotchas

- **The origin (CSRF) check is off in tests** unless `advanced.disableOriginCheck: false` is set explicitly: Better Auth detects test runs and skips it. (source: `context/create-context.mjs`)
- **The generated schema uses `timestamp` without time zone.** node-postgres reads and writes those in the process's local time, so an API on the host (IST) and in Docker (UTC) sharing one database disagree on session expiry. Add `withTimezone: true` after generating.
- **Same site, not same origin.** `localhost:3000` and `localhost:4000` are the same site, so the `Lax` cookie flows on `fetch(..., { credentials: 'include' })` with CORS `credentials: true`. In production the app and API need subdomains of one domain (ADR 0010).
- **`express.json()` before the handler breaks every auth POST.** Keep the mount order.
