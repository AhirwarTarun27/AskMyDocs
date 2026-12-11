'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { workspaceResponseSchema, type WorkspaceResponse } from '@askmydocs/shared';
import { API_URL } from '@/lib/api';
import { DocumentList } from './document-list';
import { UploadButton } from './upload-button';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; workspace: WorkspaceResponse }
  | { kind: 'offline' }
  | { kind: 'failed'; error: unknown };

/** How often the list refreshes while a Document is Queued or Processing. */
const pollMs = 2000;

/** The workspace, or 'logged-out' when the API has no session for this browser. */
async function fetchWorkspace(): Promise<State | 'logged-out'> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/workspace`, { credentials: 'include' });
  } catch {
    return { kind: 'offline' };
  }
  if (res.status === 401) return 'logged-out';
  try {
    return { kind: 'ready', workspace: workspaceResponseSchema.parse(await res.json()) };
  } catch (error) {
    return { kind: 'failed', error };
  }
}

/** The signed-in User's workspace. Without a session the API answers 401, and we go to log in. */
export default function WorkspacePage() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'loading' });

  // setState runs in the fetch's callback, never synchronously in an effect.
  const load = useCallback(
    () =>
      fetchWorkspace().then((next) =>
        next === 'logged-out' ? router.replace('/login') : setState(next),
      ),
    [router],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const inProgress =
    state.kind === 'ready' &&
    state.workspace.documents.some((d) => d.status === 'queued' || d.status === 'processing');

  useEffect(() => {
    if (!inProgress) return;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [inProgress, load]);

  if (state.kind === 'failed') throw state.error;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      {state.kind === 'loading' && <p className="text-graphite">Loading your workspace...</p>}
      {state.kind === 'offline' && (
        <p className="text-redline">Can&apos;t reach the API. Check that it is running.</p>
      )}
      {state.kind === 'ready' && (
        <>
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight text-balance">Documents</h1>
            <p className="text-sm text-graphite">Signed in as {state.workspace.user.email}</p>
          </div>
          <UploadButton onUploaded={load} />
          <DocumentList documents={state.workspace.documents} />
        </>
      )}
    </main>
  );
}
