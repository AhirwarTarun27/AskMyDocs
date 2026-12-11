# Design

How AskMyDocs looks. Read before any UI work. Tokens live in `apps/web/src/app/globals.css`.

## The idea: two voices

Users act on these Answers, so every screen keeps two voices apart:

- **The app's voice** (UI, Answers): Public Sans, ink on page.
- **The Document's words** (Citation quotes): Source Serif 4, set on a highlighter mark, like a passage marked in a printout.

The marked quote is the one bold element. Everything around it stays quiet: no shadows, no gradients, no cards around every block. Space and thin rules separate things.

## Color

Use only these tokens (`bg-page`, `text-ink`, `border-rule`...). Tailwind's default palette is switched off, so `bg-white` or `text-gray-500` produce nothing.

| Token | Day | Night | Use |
|---|---|---|---|
| `page` | `#F5F7F8` | `#131A21` | Background |
| `surface` | `#FFFFFF` | `#1B232C` | Inputs, hover fill, the question box |
| `rule` | `#C9D0D6` | `#3A4652` | Dividers only (decorative: 1.5:1 day, 1.8:1 night) |
| `ink` | `#17212B` | `#E4E8EC` | Text, primary buttons (`bg-ink text-page`), focus ring |
| `graphite` | `#5B6470` | `#9AA5B1` | Secondary text, Queued and Processing, input borders |
| `marker` | `#F2E35C` | `#5E5620` | Behind quoted Document text, nothing else |
| `marker-ink` | `#17212B` | `#F7F1C6` | Text on `marker` |
| `redline` | `#B3261E` | `#F28B82` | Failed, errors, Delete |

Every text pairing passes WCAG AA (lowest: graphite on page, 5.6:1 day). Control borders use `graphite`, not `rule`, to keep 3:1.

## Day and night

- The `<head>` script in `layout.tsx` sets `data-theme` on `<html>` before first paint: the User's saved choice, else the system setting. `ThemeToggle` switches and saves it (`localStorage` key `theme`).
- Tokens switch themselves, so components never need `dark:` for colors. Use `dark:` only to swap content, as the toggle's label does.
- Check every new screen in both modes before calling it done.

## Type

| Role | Classes |
|---|---|
| Page title | `text-3xl font-semibold tracking-tight text-balance` |
| Section heading | `text-xl font-semibold` |
| Body, Answers | `text-base` (16px, line-height 1.5) |
| Quoted Document text | `font-serif text-lg leading-relaxed` |
| Meta (page numbers, status, timestamps) | `text-sm text-graphite` |

- Sentence case everywhere. No all-caps labels, no eyebrow text above headings, no monospace.
- Keep reading text within `max-w-prose` (about 65 characters).

## Space and shape

- Tailwind's 4px scale. Mostly 2, 4, 6, 8 within a block; 12, 16, 24 between sections.
- Corners: `rounded` (4px) on controls only. Quotes and layout regions stay square.
- Borders separate; nothing floats. No shadows.

## Layout

Left-aligned throughout. Documents on the left, the conversation in the middle, the question box pinned at the bottom.

```
+----------------------------------------------------------+
| AskMyDocs                              Night mode  Log out |
+---------------+------------------------------------------+
| Documents     |  Question                                |
|  Lease.pdf    |  Answer text, with a Citation:           |
|  Q3 report    |  ┃ "the tenant shall pay..."  (serif,    |
|   Processing  |  ┃  marked)          Lease.pdf, page 4   |
|  Policy.pdf   |                                          |
|   Failed      |                                          |
| [Upload PDF]  |  [ Ask about your documents...     Ask ] |
+---------------+------------------------------------------+
```

Below `md`, the Documents column becomes a top section above the conversation.

## States

| State | Look |
|---|---|
| Queued | `text-sm text-graphite` "Queued" under the Document name |
| Processing | "Processing" in graphite, with a thin graphite bar that sweeps slowly (`motion-safe:` only; static under reduced motion). The only ambient motion in the app. |
| Ready | No badge. Ready is the normal case; show the page count in meta text. |
| Updating | "Updating" in graphite, with "Answers paused until the new version is ready." |
| Failed | "Failed" in redline, then the reason and what to do, in ink: "This PDF has no text layer, so it can't be read yet. Upload a PDF with selectable text." |
| Citation | The quote in `font-serif` on `bg-marker text-marker-ink` (the mark spans the text, `box-decoration-break: clone` across lines), then "Document name, page N" in meta text. |
| Not-Found Answer | Not an error. A `border border-dashed border-graphite` box, square corners, ink text: "Your documents don't contain an answer to this." No icon, no red. |
| Tombstone | The Question stays. In place of the Answer, graphite text: "Answer removed: it cited a Document you deleted." |
| Errors | Redline text saying what happened and what to do. Errors don't apologize. |

## Words

Use `GLOSSARY.md` terms in UI text (Document, Question, Answer). Buttons say what happens ("Upload PDF", "Ask", "Delete Document"), and the result uses the same verb ("Deleted").

## Components

shadcn/ui only for menus, dialogs and toasts, added in the first ticket that needs one. When added: `rounded` corners, no shadows (a `rule` border instead), and check both modes.

shadcn components use their own color names (`bg-popover`, `border-input`, `ring-ring`...). With Tailwind's default palette switched off, each one must exist in `@theme inline` or it silently renders without color. Map them onto the tokens, adding no new colors:

| shadcn name | Token |
|---|---|
| `background`, `foreground` | `page`, `ink` |
| `popover`, `card` (and their `-foreground`) | `surface`, `ink` |
| `primary`, `primary-foreground` | `ink`, `page` |
| `muted-foreground` | `graphite` |
| `accent` (hover rows) | `page` on a `surface` menu |
| `border` | `rule` |
| `input` | `graphite` |
| `ring` | `ink` |
| `destructive` | `redline` |

`shadcn init` may rewrite `globals.css` and add its own class-based `dark` variant: review its diff and keep the `data-theme` variant and the tokens above.
