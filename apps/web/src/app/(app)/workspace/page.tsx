'use client';

import { useCallback, useEffect, useState } from 'react';
import { inProgressStatuses, type WorkspaceResponse } from '@askmydocs/shared';
import { getWorkspace } from '@/lib/api';
import { useApi, type Settled } from '@/lib/use-api';
import { AskPanel } from './ask-panel';
import { DocumentList } from './document-list';
import { UploadButton } from './upload-button';

/** How often the list refreshes while a Document is Queued or Processing. */
const pollMs = 2000;

/** The signed-in User's workspace. Without a session the API answers 401, and we go to log in. */
export default function WorkspacePage() {
  const [state, setState] = useState<{ kind: 'loading' } | Settled<WorkspaceResponse>>({
    kind: 'loading',
  });
  const run = useApi();

  // setState runs in the fetch's callback, never synchronously in an effect.
  const load = useCallback(
    () => run(getWorkspace()).then((result) => result && setState(result)),
    [run],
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

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12">
      {state.kind === 'loading' && <p className="text-graphite">Loading your workspace...</p>}
      {state.kind === 'failed' && <p className="text-redline">{state.message}</p>}
      {state.kind === 'ok' && (
        // docs/design.md (Layout): Documents on the left, the conversation beside them.
        <div className="grid gap-12 md:grid-cols-[16rem_1fr]">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-3xl font-semibold tracking-tight text-balance">Documents</h1>
              <p className="text-sm break-words text-graphite">
                Signed in as {state.data.user.email}
              </p>
            </div>
            <UploadButton onUploaded={load} />
            <DocumentList documents={state.data.documents} />
          </div>
          <AskPanel />
        </div>
      )}
    </main>
  );
}
