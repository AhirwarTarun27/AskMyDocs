import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = { title: 'Page not found - AskMyDocs' };

/** Any unknown URL. Without this file Next's own 404 page ignores the day/night tokens. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-24">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          There is no page at this address.
        </h1>
        <p className="text-graphite">Check the address, or start again from the home page.</p>
        <Link href="/" className="w-fit rounded border border-graphite px-4 py-2">
          Go to the home page
        </Link>
      </main>
    </>
  );
}
