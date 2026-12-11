# Plan

The order of work and the current defaults. Reasons live in `docs/adr/`. Once step 3 runs, GitHub issues are the live task board and this file tracks phases only.

## Setup

- [x] 1. **Docs:** ADRs, glossary, plan, AI log, README outline, CLAUDE.md v1.
- [x] 2. **Tooling:** install the frontend-design and supabase-postgres-best-practices skills; install the `gh` CLI and run `gh auth login`; run `/setup-matt-pocock-skills` (tracker: GitHub issues); add `.claude/settings.json` guardrails (block reading or editing `.env`, block risky git commands).
- [x] 3. **Spec and tickets:** `/mattpocock-skills:to-spec`, then `/mattpocock-skills:to-tickets`. Spec #1, tickets #2 to #8; the scaffold is #2.
- [ ] 4. **Research notes** in `docs/research/`, each written at the start of the ticket that needs it (#2 to #6): Better Auth with Express and Drizzle; Drizzle with pgvector; transformers.js running bge-small-en-v1.5 in Node; pg-boss; the Groq SDK, live model list and free limits; PDF text extraction that keeps page numbers.
- [x] 5. **Scaffold** (#2): npm workspaces; `create-next-app` (TypeScript, Tailwind, App Router); Express with TypeScript; `packages/shared`; Vitest; ESLint and Prettier; Docker Compose with Postgres and pgvector; Drizzle config and the first migration; `.env.example`; pre-commit checks (typecheck, lint, secret scan); GitHub Actions CI; a health-check route the web page calls. Done when `docker compose up`, typecheck, lint and tests pass and `CLAUDE.md` lists the real commands.
- [x] 6. **Design direction** (#3): frontend-design skill writes `docs/design.md` (palette, type, spacing, and how Processing, Failed and Not-Found look), then Tailwind theme tokens, with day and night mode from the start. shadcn/ui only for menus, dialogs and toasts, added in the first ticket that needs one, restyled to the design.

## Phase 1: MVP

One thin path through every layer. Owner scoping and its isolation tests are part of every slice.

1. **Accounts.** Sign up, log in, log out with database sessions; the app page requires a session.
   _Done when:_ a logged-out visitor is sent to log in, and two Users see only their own empty workspace.
2. **Upload and Processing.** Upload a PDF; a Version goes Queued, Processing, then Ready or Failed (with a reason). The worker extracts text with page numbers, cuts Chunks, embeds them locally, stores them, and deletes the file bytes. The document list shows live status.
   _Done when:_ a multi-page PDF reaches Ready, its Chunks carry page numbers, the file bytes are gone, and a scanned PDF fails with a clear message.
3. **Ask.** Retrieval over the User's Ready Latest Versions; a streamed Groq Answer; the citation check; the Not-Found Answer; one running Chat History with a clear button.
   _Done when:_ an answerable Question shows Verified Citations (Document, page, quote), an unanswerable one gets the Not-Found Answer, and no Question ever retrieves another User's Chunks.
4. **Delete.** Deleting a Document removes everything derived from it and turns Answers that cited it into Tombstones.
   _Done when:_ after delete, no Chunk, Embedding or Citation of that Document remains and the same Question no longer finds it.

## Phase 2, in order

1. Rate limits and upload caps, Turnstile on sign-up, then deploy (and measure, see below).
2. Versions: "Upload new version", same-name prompt, duplicate detection, Updating state, swap on Ready.
3. Tables: prototype layout-aware extraction on 3 or 4 real table-heavy PDFs, then build what the prototype proves.
4. "What's in this document": a short summary and suggested Questions after Processing.
5. Evaluation Set, then better Retrieval (keyword search merged with vector search, optional local reranker), each kept only if the Evaluation Set shows a gain. Tune the relevance threshold here.
6. Row-Level Security as the second privacy lock.
7. Follow-up Questions, with separate conversations.
8. DOCX, TXT and MD files.
9. "Ask only this Document" filter.

## Measure before deciding

- **Hosting (ADR 0010):** on Render's free plan (512 MB RAM, 0.1 CPU), measure peak memory and time to process a 100-page PDF. If it does not fit, choose between Cloudflare Workers AI embeddings and a free VM with a Cloudflare Tunnel.

## Defaults

All limits are environment variables; these are the starting values while only reviewers use the app.

| Setting | Default |
|---|---|
| Questions per User | 10 per hour |
| Uploads per User | 5 per day |
| File size | 10 MB |
| Pages per file | 100 |
| Documents per User | 10 |
| Sign-ups per IP | 3 per hour (plus Turnstile once deployed) |
| Chunk size | about 250 to 300 words, always under the model's 512-token input; small overlap; tables whole, split by rows with the header repeated when too big |
| Retrieval | best 20 candidates, top 5 sent to the model |
| File types (MVP) | PDF with a text layer; scanned PDFs get a clear "can't read this yet" |

## Not building in the first version

These feed the README.

- AWS (Textract, Bedrock, S3) and paid AI APIs: zero budget, and AWS's free plan is not meant for sensitive data (ADR 0002).
- Keeping or downloading original files, and an in-page PDF viewer (ADR 0007).
- Reading scanned PDFs (OCR).
- Vision-model table extraction: Groq's free tier appears to have dropped its vision models (to confirm in research).
- Sharing documents between Users, or teams.
- Email verification and password reset, which need email sending.
- Retrieval tuned for languages other than English (ADR 0003).
