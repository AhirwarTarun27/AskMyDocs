'use client';

import { SiteHeader } from '@/components/site-header';

export interface ErrorProps {
  /** Never shown: its text could hold anything, Document text included. */
  error: unknown;
  /** Fetches and renders the failed segment again. */
  retry: () => void;
}

/** Replaces any page that throws while rendering, with a plain message instead of the error's text. */
export default function ErrorPage({ retry }: ErrorProps) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-24">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          This page stopped working.
        </h1>
        <p className="text-redline">Something went wrong while showing it. Try again.</p>
        <button
          type="button"
          onClick={retry}
          className="w-fit rounded bg-ink px-4 py-2 font-semibold text-page"
        >
          Try again
        </button>
      </main>
    </>
  );
}
