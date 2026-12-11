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
