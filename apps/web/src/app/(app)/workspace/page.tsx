'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { inProgressStatuses, type WorkspaceResponse } from '@askmydocs/shared';
import { apiUnreachable, getWorkspace, type ApiResult } from '@/lib/api';
import { DocumentList } from './document-list';
import { UploadButton } from './upload-button';

type State =
  { kind: 'loading' } | ApiResult<WorkspaceResponse> | { kind: 'failed'; error: unknown };

/** How often the list refreshes while a Document is Queued or Processing. */
const pollMs = 2000;

/** The signed-in User's workspace. Without a session the API answers 401, and we go to log in. */
export default function WorkspacePage() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'loading' });

  // setState runs in the fetch's callback, never synchronously in an effect.
  const load = useCallback(
    () =>
      getWorkspace().then(
        (result) => (result.kind === 'logged-out' ? router.replace('/login') : setState(result)),
        (error: unknown) => setState({ kind: 'failed', error }),
      ),
    [router],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const inProgress =
    state.kind === 'ok' && state.data.documents.some((d) => inProgressStatuses.includes(d.status));

  useEffect(() => {
    if (!inProgress) return;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [inProgress, load]);

  if (state.kind === 'failed') throw state.error;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      {state.kind === 'loading' && <p className="text-graphite">Loading your workspace...</p>}
      {state.kind === 'unreachable' && <p className="text-redline">{apiUnreachable}</p>}
      {state.kind === 'error' && <p className="text-redline">{state.message}</p>}
      {state.kind === 'ok' && (
        <>
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight text-balance">Documents</h1>
            <p className="text-sm text-graphite">Signed in as {state.data.user.email}</p>
          </div>
          <UploadButton onUploaded={load} />
          <DocumentList documents={state.data.documents} />
        </>
      )}
    </main>
  );
}
