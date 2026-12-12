import Link from 'next/link';
import { ApiHealth } from '@/components/api-health';
import { SiteHeader } from '@/components/site-header';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-24">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Answers come only from the documents you upload, each with the passage it came from.
        </h1>
        <div className="flex gap-3">
          <Link href="/signup" className="rounded bg-ink px-4 py-2 font-semibold text-page">
            Sign up
          </Link>
          <Link href="/login" className="rounded border border-graphite px-4 py-2">
            Log in
          </Link>
        </div>
        <ApiHealth />
      </main>
    </>
  );
}
