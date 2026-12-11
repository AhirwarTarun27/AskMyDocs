'use client';

import { useEffect, useState } from 'react';
import type { HealthResponse } from '@askmydocs/shared';
import { getHealth, type ApiResult } from '@/lib/api';
import { useThrowToErrorPage } from '@/lib/use-throw-to-error-page';

/** Shows whether the API, and the database behind it, can be reached from this browser. */
export function ApiHealth() {
  const [state, setState] = useState<{ kind: 'loading' } | ApiResult<HealthResponse>>({
    kind: 'loading',
  });
  const throwToErrorPage = useThrowToErrorPage();

  useEffect(() => {
    getHealth().then(setState, throwToErrorPage);
  }, [throwToErrorPage]);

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
