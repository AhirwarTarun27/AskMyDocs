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
