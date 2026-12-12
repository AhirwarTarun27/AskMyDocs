import { useCallback, useState } from 'react';
import type { ApiResult } from './api';
import { goToLogIn } from './auth-client';

/** What a component gets back from an API call: the data, or a message to show the User. */
export type Settled<T> = Exclude<ApiResult<T>, { kind: 'logged-out' }>;

/**
 * Returns `run`, which settles a component's API call the way every caller would: a 401 goes
 * to log in, and a call that rejects (its response broke the shared contract) is thrown on
 * the next render, so the nearest error.tsx shows. In both cases `run` resolves to undefined,
 * leaving the component nothing to do.
 */
export function useApi() {
  const [caught, setCaught] = useState<{ error: unknown } | null>(null);
  const run = useCallback(async <T>(call: Promise<ApiResult<T>>) => {
    let result: ApiResult<T>;
    try {
      result = await call;
    } catch (error) {
      setCaught({ error });
      return;
    }
    if (result.kind === 'logged-out') {
      goToLogIn();
      return;
    }
    return result;
  }, []);
  if (caught) throw caught.error;
  return run;
}
