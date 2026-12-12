# AskMyDocs

Anyone signs up, uploads their own PDFs, and asks questions answered only from those documents, each claim backed by a checked citation. A take-home project: `docs/brief.md` holds what the reviewers asked for and will test.

## Layout

npm workspaces monorepo.

- `apps/web`: Next.js App Router + Tailwind. A client of the Express API only; all data comes over HTTP.
- `apps/api`: Express API, plus the processing worker (a second entry point in the same code).
- `packages/shared`: zod schemas for every request and response, and `endpoints` (each one's method, path and schemas), used by both apps.

Stack: Postgres + pgvector via Drizzle, Better Auth (database sessions), pg-boss job queue, local embeddings (transformers.js, bge-small-en-v1.5), Groq for answers. The reasons live in `docs/adr/`.

## Commands

Run from the repo root. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD` and `BETTER_AUTH_SECRET` first: `docker compose`, the API and the tests all need them.

- `docker compose up --build`: everything in Docker: Postgres (`localhost:5433`), API (`:4000`), Processing worker (embedding model baked into its image), web app (`:3000`).
- `docker compose up -d db`: only Postgres, for working with the dev servers below (they use the same ports as the API and web containers).
- `npm run dev -w @askmydocs/api`: API on `:4000`; applies pending migrations on start.
- `npm run dev -w @askmydocs/web`: web app on `:3000`.
- `npm run worker -w @askmydocs/api`: Processing worker; takes uploaded Versions off the pg-boss queue. The first run downloads the embedding model (about 34 MB).
- `npm run typecheck`, `npm run lint`, `npm test`: all workspaces. Tests need the database up.
- `npm run format` / `npm run format:check`: Prettier (code and config; Markdown is skipped).
- `npm run secretlint`: secret scan of the whole repo.
- `npm run db:generate -w @askmydocs/api`: new migration from `apps/api/src/platform/db/schema.ts`.
- `npm run db:studio -w @askmydocs/api`: browse the tables at `https://local.drizzle.studio` (needs the database up and `DATABASE_URL` in `.env`).
- `npm run build -w @askmydocs/web`, then `npm start -w @askmydocs/web`: production build and server.
- `npm start -w @askmydocs/api`: API without watch mode.

The pre-commit hook (husky) runs secretlint on staged files, then typecheck, lint and format check. CI (`.github/workflows/ci.yml`) runs all of the above plus tests and the web build on pull requests and pushes to `main`.

## Invariants

Every change keeps these. Each has an ADR with the why.

1. **Owner scoping.** All user-data reads and writes go through a feature's `apps/api/src/modules/*/data.ts`, and every function there takes the owner's userId. Each data path has an isolation test proving another user cannot read, search or delete it. Postgres Row-Level Security adds a second lock in phase 2.
2. **Latest Version only.** Only a Document's Latest Version answers, and only once Ready; while it is Processing, the Document answers nothing. (ADR 0006)
3. **Delete means gone.** Deleting a Document removes its Versions, Chunks and Embeddings in one transaction and turns Answers that cited it into Tombstones. Uploaded file bytes are deleted once processed. (ADR 0007)
4. **Verified Citations.** An Answer shows a Citation only when its quote appears word-for-word in the cited Chunk; with none verified, the user gets the Not-Found Answer. (ADR 0004)
5. **Document text is untrusted data.** It enters prompts inside delimiters as material to quote, and Answers render as text or markdown with HTML disabled.
6. **Logs hold ids, counts and timings only.** Document text, Questions and Answers stay out of logs.
7. **Free tiers only.** Flag anything that would cost money to Tarun before using it. (ADR 0002)
8. **Secrets live in `.env`** (gitignored); `.env.example` lists the names with empty values.

## How we work

- Work arrives as GitHub issues: one issue, one branch, one PR, merged with a merge commit so the small commits stay in history.
- Branch names: `<type>/<issue-number>-<short-slug>`, with the commit types (feat, fix, refactor, docs, test, chore), e.g. `feat/4-accounts`.
- Test-first (tdd skill) for the invariants and the citation check. Tests run against the real Postgres in Docker; mock only third-party HTTP such as Groq.
- Before opening a PR, run the code-review, simplify and security-review skills.
- A PR is done when typecheck, lint and tests pass and every lesson from it is recorded (next section).
- Use the terms in `GLOSSARY.md` in code, tickets and UI text.
- TypeScript stays on 6.0.x: TypeScript 7 (the Go port) is npm `latest`, but typescript-eslint supports only `<6.1`. `@types/node` matches the Node major we run (24), not npm `latest`.
- ESLint stays on 9.x repo-wide: `eslint-config-next` pulls `eslint-plugin-react`, `-import` and `-jsx-a11y`, which peer on ESLint `<=9`. ESLint 10 at the root fails `npm install` with ERESOLVE. `create-next-app` writes `"eslint": "^10"`; keep it on `^9`.
- Prettier reads only the root `.gitignore`. A tool folder that ignores itself with its own `.gitignore` (such as `.playwright-mcp/` from the Playwright MCP browser) must also go in `.prettierignore`, or `format:check` and the pre-commit hook fail.
- The Playwright MCP `browser_file_upload` takes only files inside the repo: put test PDFs in `.playwright-mcp/`.
- Subagents in a git worktree: skills such as code-review and security-review read the main checkout, so review the worktree's branch diff by hand. Restate the commit rules (no trailers, ask before committing) in every subagent prompt.
- Text files are UTF-8. Windows PowerShell 5.1 redirection (`>`, `echo >>`) writes UTF-16, so create files with the editor tools or Bash. If git shows a text file as `Bin` in a diff, check its encoding with `file <path>`.

## Keeping context across sessions

A new session knows only what is written down.

- **Look before searching.** Before a web search or guessing a library API, read `docs/research/` and the `CLAUDE.md` of the folder you are working in.
- **Record every lesson.** A lesson is anything that cost a detour: a wrong API, a config trap, a dead end. In the same commit as the fix, add one line to the nearest `CLAUDE.md` (folder-specific traps go in `apps/*/CLAUDE.md`), or write a research note for longer findings. When the AI caused it, also add an entry to `docs/ai-log.md`.
- **Decisions are append-only.** Changing a settled decision means a new ADR that supersedes the old one.
- **Keep this file under ~150 lines.** Move detail into a folder `CLAUDE.md` or `docs/` and link it.
- **Stopping mid-ticket:** suggest Tarun runs `/mattpocock-skills:handoff`, which writes a note pointing at the issue and branch.

## Docs

- `docs/plan.md`: order of work, MVP slices, phase 2 order, current defaults (limits, chunk sizes). Read when picking up work.
- `docs/adr/`: why each hard decision went the way it did. Read before changing storage, auth, models, processing or hosting.
- `GLOSSARY.md`: the project's words.
- `docs/research/`: verified library and service facts, each with the version it was checked against.
- `docs/ai-log.md`: AI mistakes caught, for the submission.
- `docs/design.md`: the visual design (two voices, color tokens, day and night, states). Read before any UI work.

## Agent skills

### Issue tracker

GitHub Issues on this repo, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.
