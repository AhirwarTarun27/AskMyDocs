import { z } from 'zod';

/** Response of GET /health: whether the API is up and can reach Postgres. */
export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  database: z.enum(['ok', 'unreachable']),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
