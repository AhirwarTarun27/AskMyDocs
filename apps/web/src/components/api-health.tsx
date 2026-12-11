'use client';

import { useEffect, useState } from 'react';
import type { HealthResponse } from '@askmydocs/shared';
import { getHealth, type ApiResult } from '@/lib/api';

type State = { kind: 'loading' } | ApiResult<HealthResponse> | { kind: 'failed'; error: unknown };

/**
 * Shows whether the API, and the database behind it, can be reached from this browser.
 * A response that breaks the shared contract is rethrown during render, for the error page.
 */
export function ApiHealth() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    getHealth().then(setState, (error: unknown) => setState({ kind: 'failed', error }));
  }, []);

  if (state.kind === 'failed') throw state.error;
  if (state.kind === 'loading') return <p className="text-graphite">Checking the API...</p>;
  if (state.kind !== 'ok') {
    const reason = state.kind === 'error' ? state.message : 'unreachable';
    return <p className="text-redline">API: {reason}</p>;
  }
  return (
    <p className={state.data.status === 'ok' ? 'text-graphite' : 'text-redline'}>
      API: {state.data.status}, database: {state.data.database}
    </p>
  );
}
