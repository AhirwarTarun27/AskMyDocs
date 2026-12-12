# AI log

Where the AI got something wrong, and how it was caught. The brief asks for one such case in the submission; the README links the clearest entry. Add an entry in the same commit as the fix.

## Entry format

### YYYY-MM-DD: one-line title

- **What the AI did:**
- **How it was caught:** the failing test, review or manual check, with a link to the commit or test.
- **Fix:** the commit, and any rule added to a `CLAUDE.md`.

## Entries

### 2026-12-10: README committed as UTF-16

- **What the AI did:** rewrote `README.md` over the repo's first README, which was UTF-16 (likely created with PowerShell 5.1 `echo >>`). The rewrite kept that encoding, and the AI committed it without checking.
- **How it was caught:** the commit summary showed `README.md | Bin 38 -> 8336 bytes`, a markdown file treated as binary. `file README.md` confirmed UTF-16, so GitHub could not diff it.
- **Fix:** converted the file to UTF-8, and added a rule about text file encoding to `CLAUDE.md`.

### 2026-12-11: The previous User's workspace survived log out

- **What the AI did:** logged out with `router.replace('/login')`. Next 16 keeps visited routes mounted but hidden, so the signed-out page still held the previous User's workspace (email, Documents) in its DOM and state, a step from showing again on Back.
- **How it was caught:** a manual browser check after log out found two `<main>` elements, one with the old User's email.
- **Fix:** log out with a full page load, which drops all client state; the check now finds one `<main>` and no trace of the User. Rule added to `apps/web/CLAUDE.md`.

### 2026-12-11: Failed log-in cleared the email field

- **What the AI did:** submitted the auth forms through a React 19 form `action`. React resets a form after its action runs, so a wrong password also wiped the email, and the next attempt was blocked as empty.
- **How it was caught:** the same manual browser check: the correct password after a wrong one did not log in, and the snapshot showed an empty Email field.
- **Fix:** `onSubmit` with `preventDefault` in `components/auth-form.tsx`. Rule added to `apps/web/CLAUDE.md`.

### 2026-12-11: Thrown errors could carry Document text into pg-boss

- **What the AI did:** kept logs to error names (Drizzle error messages hold query values), but rethrew the original error from the Processing job handler. pg-boss stores a thrown error, message and stack, in its job table, which is not purged when a Document is deleted. Express's default error handler also printed whole errors.
- **How it was caught:** the Spec review before the PR, confirmed in `pg-boss/dist/manager.js`. The retry test now checks the thrown error holds no Document text.
- **Fix:** the handler throws a fresh error naming only the original's type, and the API has its own error handler that logs the name only. Rule extended in `apps/api/CLAUDE.md`.

### 2026-12-11: A Chunk could exceed the model's 512 tokens

- **What the AI did:** shortened an over-long Chunk word by word, stopping at one word. Text without spaces, such as Japanese, is one "word" of hundreds of tokens, so the embedding model would silently cut it.
- **How it was caught:** the Spec review; a chunker test with 960 Japanese characters then produced one Chunk over the limit.
- **Fix:** the chunker cuts such a word into parts. Fact added to `docs/research/transformers-bge-small.md`.

### 2026-12-12: Relevance threshold set from too few Questions

- **What the AI did:** set the relevance threshold to 0.6 from a handful of test Questions, where answerable ones scored 0.71 or more and off-topic ones 0.47 or less.
- **How it was caught:** a live check against Groq: "Is limescale covered?" scored 0.535 against the page that answers it and got the Not-Found Answer.
- **Fix:** default lowered to 0.5 (42494f9); the scores and the reasoning are in `docs/research/transformers-bge-small.md`.

### 2026-12-12: The "not Ready" test passed without the Ready filter

- **What the AI did:** tested invariant 2 with a Queued Version. A Queued Version has no Chunks yet, so the test passed even with the Ready filter removed from `retrieveChunks`.
- **How it was caught:** a mutation check: deleting each filter in `modules/ask/data.ts` in turn, and running the tests. The owner filter failed 4 tests; the Ready and Latest filters failed none.
- **Fix:** `ask.test.ts` now sets a Version with Chunks back to Processing, and inserts a newer Queued Version, in the database. Each filter now fails at least one test when removed.

### 2026-12-12: Removing prompt tags in one pass let a tag reassemble

- **What the AI did:** `neutralize` in `modules/ask/prompt.ts` removed `<chunk>`-style tags from Document text in a single pass, so `</chu</chunk>nk>` became `</chunk>` and could close the delimiter early.
- **How it was caught:** a prompt-injection test in `prompt.test.ts` written for that input.
- **Fix:** `neutralize` repeats until the text stops changing.

### 2026-12-12: A sed rename rewrote words in the system prompt

- **What the AI did:** renamed Source to RetrievedChunk and `[S1]` to `[C1]` with `sed` across `modules/ask`. It also replaced the plain word in prose, leaving the system prompt saying "inside a marker" and "the marker of the marker".
- **How it was caught:** reading the diff before committing.
- **Fix:** the prompt reworded by hand, and the nested-tag test corrected.

### 2026-12-12: Review skills reviewed the main checkout, not the worktree

- **What the AI did:** the two subagents working in git worktrees on #14 and #15 ran the code-review and security-review skills, which read the main checkout's diff, not their own branch.
- **How it was caught:** the agents saw the reviewed diff did not match their branch.
- **Fix:** both re-ran the security review by hand on their branch diff. Rule added to `CLAUDE.md`.

### 2026-12-12: Theme script rendered in global-error

- **What the AI did:** put the theme `<script>` in `HtmlShell`, which `global-error.tsx` also renders. That page renders in the browser, where React never runs a `<script>` it renders and logs a console error.
- **How it was caught:** the browser console during a manual check of the error pages.
- **Fix:** the script lives only in the root layout (c97b57a). Rule in `apps/web/CLAUDE.md`.

### 2026-12-12: Commits carried attribution trailers against the commit rule

- **What the AI did:** ended commits with a `Co-Authored-By` trailer, following a harness default over Tarun's rule of no trailers. The subagents on #14 and #15 did the same, as their prompts did not restate the rule.
- **How it was caught:** Tarun stopped a commit that had a trailer and had not been shown to him first; checking the rule then found the trailer on most commits of the three branches.
- **Fix:** commits from 8ab7fbe on have none, and the commit rules go into every subagent prompt (`CLAUDE.md`).

### 2026-12-12: Ran `python` against the uv-only rule

- **What the AI did:** chained a stray `python -` into a shell command, which the rules forbid (Python runs only through `uv run`). It waited on stdin and hung the command.
- **How it was caught:** the command never returned.
- **Fix:** stopped it by task id; no Python was needed.

### 2026-12-12: A dropped Answer stream replaced the workspace with the error page

- **What the AI did:** wrote `askQuestion` in `apps/web/src/lib/api.ts` so a connection lost mid-Answer made it reject, though its own rule keeps rejections for contract breaks. The error page then replaced the workspace and the conversation was lost. A stream ending without its final event left "Checking citations..." on screen for good.
- **How it was caught:** an architecture review of the web to API seam.
- **Fix:** `askQuestion` reads the whole stream and resolves to the outcome: a dropped connection is `unreachable`, a missing final event an error. Tests in `api.test.ts`.

### 2026-12-12: Uploads trusted Better Auth's origin check, which covers only its own routes

- **What the AI did:** relied on Better Auth's origin check and the SameSite=Lax cookie to stop forged requests. The check covers only `/api/auth/*`, and Lax lets through other origins of the same site, so a multipart `POST /documents` (no CORS preflight) from a sibling subdomain or another localhost port stored a Document as the User.
- **How it was caught:** an architecture review of the web to API seam; a test then got 201 for a forged upload.
- **Fix:** `requireWebOrigin` refuses every write on the user routes unless `Origin` is the web app's. Tests in `workspace.test.ts`.

### 2026-12-12: A test "reproduced" a bug that the database did not have

- **What the AI did:** acted on a review finding that another User's Chunks could crowd the HNSW index and leave a User with no results. Its test filled the index with 600 identical copies of one Embedding; the test failed, and the AI added a fix that turns on iterative scans.
- **How it was caught:** with the fix the test still failed in the full suite. The query plan, and `show hnsw.iterative_scan`, showed pgvector 1.0 already scans iteratively by default (as `docs/research/drizzle-pgvector.md` said); the identical vectors had made a row unreachable.
- **Fix:** the fix was dropped and the test copies get a tiny random offset; the test now fails only with iterative scans off. Fact added to the research note.
