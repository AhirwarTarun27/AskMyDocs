'use client';

import { useCallback, useEffect, useState } from 'react';
import { inProgressStatuses, type WorkspaceResponse } from '@askmydocs/shared';
import { getWorkspace } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { AskPanel } from './ask-panel';
import { DocumentList } from './document-list';
import { UploadButton } from './upload-button';

/** How often the list refreshes while a Document is Queued or Processing. */
const pollMs = 2000;

/** The signed-in User's workspace. Without a session the API answers 401, and we go to log in. */
export default function WorkspacePage() {
  // The last good workspace stays on screen through a failed refresh, so the conversation survives it.
  const [workspace, setWorkspace] = useState<WorkspaceResponse>();
  const [error, setError] = useState<string>();
  const run = useApi();

  // setState runs in the fetch's callback, never synchronously in an effect.
  const load = useCallback(
    () =>
      run(getWorkspace()).then((result) => {
        if (!result) return;
        if (result.kind === 'ok') {
          setWorkspace(result.data);
          setError(undefined);
        } else {
          setError(result.message);
        }
      }),
    [run],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const inProgress = workspace?.documents.some((d) => inProgressStatuses.includes(d.status));

  useEffect(() => {
    if (!inProgress) return;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [inProgress, load]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12">
      {!workspace && !error && <p className="text-graphite">Loading your workspace...</p>}
      {error && <p className="text-redline">{error}</p>}
      {workspace && (
        // docs/design.md (Layout): Documents on the left, the conversation beside them.
        <div className="grid gap-12 md:grid-cols-[16rem_1fr]">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-3xl font-semibold tracking-tight text-balance">Documents</h1>
              <p className="text-sm break-words text-graphite">
                Signed in as {workspace.user.email}
              </p>
            </div>
            <UploadButton onUploaded={load} />
            <DocumentList documents={workspace.documents} />
          </div>
          <AskPanel />
        </div>
      )}
    </main>
  );
}
