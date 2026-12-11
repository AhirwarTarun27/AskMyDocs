'use client';

import { useRouter } from 'next/navigation';
import { useState, type ChangeEvent } from 'react';
import { apiUnreachable, uploadDocument } from '@/lib/api';

/** Picks a PDF and uploads it at once; the API's refusal, if any, shows below the button. */
export function UploadButton({ onUploaded }: { onUploaded: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // A response that breaks the shared contract, rethrown during render for the error page.
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);

  if (failure) throw failure.error;

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setPending(true);
    setError(null);
    const result = await uploadDocument(file).catch((error: unknown) => setFailure({ error }));
    input.value = ''; // So choosing the same file again uploads it again.
    setPending(false);
    if (!result) return;
    if (result.kind === 'ok') onUploaded();
    else if (result.kind === 'logged-out') router.replace('/login');
    else setError(result.kind === 'error' ? result.message : apiUnreachable);
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        className={`w-fit cursor-pointer rounded bg-ink px-4 py-2 font-semibold text-page has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${pending ? 'pointer-events-none opacity-60' : ''}`}
      >
        {pending ? 'Uploading...' : 'Upload PDF'}
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={upload}
          disabled={pending}
          className="sr-only"
        />
      </label>
      {error && <p className="text-sm text-redline">{error}</p>}
    </div>
  );
}
