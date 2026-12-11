'use client';

import { useState, type ChangeEvent } from 'react';
import { z } from 'zod';
import { API_URL } from '@/lib/api';

const apiErrorSchema = z.object({ error: z.string() });

/** Picks a PDF and uploads it at once; the API's refusal, if any, shows below the button. */
export function UploadButton({ onUploaded }: { onUploaded: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setPending(true);
    setError(null);
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await fetch(`${API_URL}/documents`, {
        method: 'POST',
        body,
        credentials: 'include',
      });
      if (res.ok) onUploaded();
      else setError(apiErrorSchema.safeParse(await res.json()).data?.error ?? 'Upload failed.');
    } catch {
      setError("Can't reach the API. Check that it is running.");
    }
    input.value = ''; // So choosing the same file again uploads it again.
    setPending(false);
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
