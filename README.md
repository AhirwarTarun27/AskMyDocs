# ChatWithDocs

Upload your own documents and ask questions in plain language. Every answer comes only from your documents, with a citation you can check. When your documents don't say, the app tells you so instead of guessing.

> Status: planning is done and the build is starting. Sections marked _(to come)_ fill in as features land.

## Try it

- **Live:** _(to come)_
- **Run locally:** _(to come: one `docker compose up`, plus a free Groq API key)_

## How it works

1. **Upload.** A PDF becomes a Version of a Document and joins a job queue.
2. **Processing.** A background worker extracts the text with page numbers, cuts it into Chunks (tables kept whole), embeds each Chunk on our own server, stores everything in Postgres with pgvector, and deletes the file.
3. **Ask.** The Question is embedded and matched only against your own Documents that are Ready.
4. **Answer.** If nothing matches well enough, you get "not in your documents" without calling the AI. Otherwise a Groq model answers from the best Chunks, quoting the sentence behind each claim.
5. **Check.** Each quote must appear word-for-word in its Chunk. Unverified citations are dropped, and an answer left with none becomes "not in your documents".

Terms are defined in [`GLOSSARY.md`](GLOSSARY.md).

## Decisions and trade-offs

Each decision has a short record in [`docs/adr/`](docs/adr/):

1. [One Postgres database holds everything, vectors included](docs/adr/0001-one-postgres-for-everything.md)
2. [Zero budget: free tiers only (and why not AWS)](docs/adr/0002-zero-budget-free-tiers-only.md)
3. [Embeddings run locally with an English-first model](docs/adr/0003-local-embeddings-english-first.md)
4. [Groq writes answers through our own pipeline; our code verifies every citation](docs/adr/0004-groq-answers-with-our-own-citation-check.md)
5. [Login uses database sessions, not JWTs](docs/adr/0005-database-sessions-not-jwt.md)
6. [Only a document's latest version answers](docs/adr/0006-latest-version-only-answers.md)
7. [Delete means gone, and uploaded files are not kept](docs/adr/0007-delete-means-gone.md)
8. [Processing runs in a separate worker fed by a Postgres job queue](docs/adr/0008-postgres-job-queue-and-worker.md)
9. [Express is the only API that touches data](docs/adr/0009-express-is-the-only-data-api.md)
10. [Deploy on free tiers, under one domain](docs/adr/0010-free-hosting-under-one-domain.md) (proposed)

## What we chose not to build

- **AWS and paid AI APIs.** The project runs on free tiers only, and AWS's free plan is not meant for sensitive data.
- **Keeping original files.** No download or in-page PDF viewer; citations show the quote and page instead.
- **Reading scanned PDFs (OCR).** They fail with a clear message.
- **Sharing documents or teams.**
- **Email verification and password reset**, which need email sending.
- **Retrieval tuned for languages other than English.**

## Biggest risks

- **Shared free AI quota.** All users share Groq's free limits. Under load, answers wait or fail with a "busy" message.
- **A checked quote is not a checked conclusion.** Verification proves the quoted text exists, not that the answer reasons correctly from it.
- **Hard tables.** Tables with merged cells or no borders may be read poorly.
- **Instructions hidden in documents** written by others. Our defenses reduce this risk but cannot remove it.
- **Third parties see some data.** Groq sees each question and the passages sent with it, and may keep logs for up to 30 days unless Zero Data Retention is on. Hosting providers store the database and its backups.
- **Free hosting sleeps.** The first request after a quiet spell can take about a minute.

## AI setup

- [`CLAUDE.md`](CLAUDE.md): rules, invariants, and how context is kept across sessions. Folder-level `CLAUDE.md` files hold area-specific lessons.
- Skills used: grilling (planning), research, domain-modeling, prototype, tdd, diagnosing-bugs, code-review, simplify, security-review, pr, to-spec, to-tickets, frontend-design, supabase-postgres-best-practices. Where each comes from:
  - [`.claude/settings.json`](.claude/settings.json) `enabledPlugins`: [mattpocock-skills](https://github.com/mattpocock/skills) and Anthropic's frontend-design, both from the official plugin marketplace. Claude Code offers to install them when the repo is opened.
  - [`.claude/skills/`](.claude/skills/): supabase-postgres-best-practices, copied (MIT) from [supabase/agent-skills](https://github.com/supabase/agent-skills) at `c9be0e9`, because its plugin also adds a hosted Supabase connection we don't use.
  - Built into Claude Code: simplify, security-review.
- [`.claude/settings.json`](.claude/settings.json) also holds guardrails: the AI cannot read or edit `.env` files or run destructive git commands.
- [`docs/ai-log.md`](docs/ai-log.md): every place the AI was wrong and how it was caught. The one we highlight: _(to come)_.
