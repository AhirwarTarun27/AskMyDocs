@AGENTS.md

## Traps

- Next.js reads `.env` only from `apps/web`; `next.config.ts` loads the repo-root `.env` so there is one env file. `NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing them.
- `@askmydocs/shared` ships TypeScript source and must stay in `transpilePackages`.
