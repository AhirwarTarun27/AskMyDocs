'use client';

import { useEffect, useState } from 'react';
import type { HealthResponse } from '@askmydocs/shared';
import { getHealth } from '@/lib/api';
import { useApi, type Settled } from '@/lib/use-api';

/** Shows whether the API, and the database behind it, can be reached from this browser. */
export function ApiHealth() {
  const [state, setState] = useState<{ kind: 'loading' } | Settled<HealthResponse>>({
    kind: 'loading',
  });
  const run = useApi();

  useEffect(() => {
    void run(getHealth()).then((result) => result && setState(result));
  }, [run]);

  if (state.kind === 'loading') return <p className="text-graphite">Checking the API...</p>;
  if (state.kind === 'failed') return <p className="text-redline">{state.message}</p>;
  return (
    <p className={state.data.status === 'ok' ? 'text-graphite' : 'text-redline'}>
      API: {state.data.status}, database: {state.data.database}
    </p>
  );
}
