@AGENTS.md

Read `docs/design.md` before any UI work: use only its color tokens, and check every screen in day and night mode.

## Traps

- Next.js reads `.env` only from `apps/web`; `next.config.ts` loads the repo-root `.env` so there is one env file. `NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing them.
- `@askmydocs/shared` ships TypeScript source and must stay in `transpilePackages`.
- `globals.css` sets `--color-*: initial`, so Tailwind's default colors (`bg-white`, `text-gray-500`) generate nothing, silently. Use the design tokens.
- `applyTheme` in `src/lib/theme.ts` is serialized with `toString()` into the `<head>` script, so it must not use imports or outer constants: they would be undefined in the browser.
