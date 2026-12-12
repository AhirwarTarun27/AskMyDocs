'use client';

import ErrorPage, { type ErrorProps } from './error';
import { HtmlShell } from './html-shell';
import './globals.css';

/** Replaces the root layout when it throws, so it brings its own document, styles and fonts. */
export default function GlobalError(props: ErrorProps) {
  return (
    <HtmlShell>
      <title>AskMyDocs</title>
      <ErrorPage {...props} />
    </HtmlShell>
  );
}
