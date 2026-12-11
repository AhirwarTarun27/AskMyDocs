'use client';

import { useEffect, useState } from 'react';
import { healthResponseSchema, type HealthResponse } from '@askmydocs/shared';
import { API_URL } from '@/lib/api';

type State =
  | { kind: 'loading' }
  | { kind: 'done'; health: HealthResponse }
  | { kind: 'offline' }
  | { kind: 'failed'; error: unknown };

/**
 * Shows whether the API, and the database behind it, can be reached from this browser.
 * Only a network failure reads as "unreachable"; a response that breaks the shared contract
 * is rethrown during render so the error boundary shows the real error.
 */
export function ApiHealth() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    fetch(`${API_URL}/health`).then(
      (res) =>
        res
          .json()
          .then((body) => setState({ kind: 'done', health: healthResponseSchema.parse(body) }))
          .catch((error: unknown) => setState({ kind: 'failed', error })),
      () => setState({ kind: 'offline' }),
    );
  }, []);

  if (state.kind === 'failed') throw state.error;
  if (state.kind === 'loading') return <p className="text-graphite">Checking the API...</p>;
  if (state.kind === 'offline') return <p className="text-redline">API: unreachable</p>;
  return (
    <p className={state.health.status === 'ok' ? 'text-graphite' : 'text-redline'}>
      API: {state.health.status}, database: {state.health.database}
    </p>
  );
}
