/**
 * What may be logged about an error: its name. Messages can hold query values, i.e.
 * Document text (Drizzle puts them there), so they stay out of logs (invariant 6).
 */
export function errorName(err: unknown) {
  return err instanceof Error ? err.name : typeof err;
}
