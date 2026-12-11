'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';

interface AuthFormProps {
  title: string;
  submitLabel: string;
  /** Runs the auth call with the form's fields; returns an error message, or null on success. */
  onSubmit: (fields: FormData) => Promise<string | null>;
  footer: { text: string; linkLabel: string; href: string };
  children: ReactNode;
}

/** The shared shell of the log-in and sign-up pages: on success, go to the workspace. */
export function AuthForm({ title, submitLabel, onSubmit, footer, children }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // onSubmit, not a form action: React resets a form after its action runs, which would
  // clear the email the User typed whenever the server refuses the attempt.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const message = await onSubmit(new FormData(event.currentTarget));
    setPending(false);
    if (message) setError(message);
    else router.replace('/workspace');
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 px-6 py-24">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {children}
        {error && <p className="text-sm text-redline">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </form>
      <p className="text-sm text-graphite">
        {footer.text}{' '}
        <Link href={footer.href} className="text-ink underline">
          {footer.linkLabel}
        </Link>
      </p>
    </main>
  );
}
