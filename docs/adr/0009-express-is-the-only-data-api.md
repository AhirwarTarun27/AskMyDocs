# Express is the only API that touches data

`apps/api` (Express) owns every read and write of user data. `apps/web` (Next.js) is a client of that HTTP API: it has no database connection, and its Server Actions and route handlers do not query data. The brief requires an Express backend, and one data path means one place to enforce owner scoping and rate limits.

The repo is an npm workspaces monorepo: `apps/web`, `apps/api`, and `packages/shared`, which holds the zod schemas for every request and response so both sides agree on the contract.
