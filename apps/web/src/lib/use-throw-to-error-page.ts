import { useCallback, useState } from 'react';

/**
 * For an error caught outside render, such as an API call that rejects because its response
 * broke the shared contract: the returned function stores it, and the next render throws it,
 * so the nearest error.tsx shows.
 */
export function useThrowToErrorPage() {
  const [caught, setCaught] = useState<{ error: unknown } | null>(null);
  const throwToErrorPage = useCallback((error: unknown) => setCaught({ error }), []);
  if (caught) throw caught.error;
  return throwToErrorPage;
}
