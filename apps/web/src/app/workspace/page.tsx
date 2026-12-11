'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { workspaceResponseSchema, type WorkspaceResponse } from '@askmydocs/shared';
import { API_URL } from '@/lib/api';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; workspace: WorkspaceResponse }
  | { kind: 'offline' }
  | { kind: 'failed'; error: unknown };

/** The signed-in User's workspace. Without a session the API answers 401, and we go to log in. */
export default function WorkspacePage() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    fetch(`${API_URL}/workspace`, { credentials: 'include' }).then(
      async (res) => {
        if (res.status === 401) return router.replace('/login');
        try {
          setState({ kind: 'ready', workspace: workspaceResponseSchema.parse(await res.json()) });
        } catch (error) {
          setState({ kind: 'failed', error });
        }
      },
      () => setState({ kind: 'offline' }),
    );
  }, [router]);

  if (state.kind === 'failed') throw state.error;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      {state.kind === 'loading' && <p className="text-graphite">Loading your workspace...</p>}
      {state.kind === 'offline' && (
        <p className="text-redline">Can&apos;t reach the API. Check that it is running.</p>
      )}
      {state.kind === 'ready' && <Workspace workspace={state.workspace} />}
    </main>
  );
}

function Workspace({ workspace }: { workspace: WorkspaceResponse }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Documents</h1>
        <p className="text-sm text-graphite">Signed in as {workspace.user.email}</p>
      </div>
      {workspace.documents.length === 0 ? (
        <p className="text-graphite">No Documents yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-rule border-y border-rule">
          {workspace.documents.map((d) => (
            <li key={d.id} className="py-3">
              {d.name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
