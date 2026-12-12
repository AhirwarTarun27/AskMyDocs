@AGENTS.md

Read `docs/design.md` before any UI work: use only its color tokens, and check every screen in day and night mode.

## Rules

- Only `src/lib/api.ts` calls the API, at the method and path `endpoints` in `@askmydocs/shared` gives each endpoint. Each endpoint gets a function there that parses the response with its `@askmydocs/shared` schema and returns an `ApiResult`: data, logged out, or failed with a message the User can read. Components never call `fetch` or build URLs; they run each call through `useApi()` (`src/lib/use-api.ts`), which sends a 401 to log in and shows `error.tsx` for a broken contract, so a component handles only data or a message. (Better Auth calls go through `src/lib/auth-client.ts`.)
- Components used by one route sit next to its `page.tsx`; components used by several go in `src/components/`.
- `src/lib/api.test.ts` tests the client through its interface, in Node with a stubbed `fetch` (the one place the web app reaches outside); the API's own tests cover the server side of each call. No database needed.

## Traps

- Next.js reads `.env` only from `apps/web`; `next.config.ts` loads the repo-root `.env` so there is one env file. `NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing them.
- `@askmydocs/shared` ships TypeScript source and must stay in `transpilePackages`.
- `globals.css` sets `--color-*: initial`, so Tailwind's default colors (`bg-white`, `text-gray-500`) generate nothing, silently. Use the design tokens.
- Next's built-in 404 and error pages inject their own `body` colors (white, or black in system dark mode), overriding the tokens. `src/app/not-found.tsx`, `error.tsx` and `global-error.tsx` replace them; keep all three. `global-error.tsx` replaces the root layout, so it renders `HtmlShell` and imports `globals.css` itself, or it loses the fonts, tokens and theme. It renders in the browser, where React never runs a `<script>` it renders (and logs an error), so the theme script goes only in the root layout's head; `ThemeToggle` applies the theme there. The root `error.tsx` also replaces the group layouts, so it renders its own `SiteHeader`.
- Next 16 passes error pages both `reset` (clears the error only) and `retry` (refreshes the route's server data, then resets). Use `retry`, and type `error` as `unknown`: it is never shown.
- A React 19 form `action` resets the form after it runs, clearing what the User typed when the server refuses. Forms that can fail use `onSubmit` with `preventDefault` (`components/auth-form.tsx`).
- Next 16 keeps visited routes mounted but hidden, with their state and DOM. Log out, or leave on a 401, with `goToLogIn()` (`src/lib/auth-client.ts`, a full page load), never `router.replace('/login')`, or the previous User's workspace survives in the page.
- A test stream that calls `controller.error()` in `start()` right after `enqueue()` loses the queued chunk once piped (`pipeThrough(new TextDecoderStream())`): the reader sees only the error. To fake a connection dropping mid-stream, error on a later `pull()` (`src/lib/api.test.ts`).
- `applyTheme` in `src/lib/theme.ts` is serialized with `toString()` into the `<head>` script, so it must not use imports or outer constants: they would be undefined in the browser.
