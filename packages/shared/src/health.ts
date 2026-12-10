import { z } from 'zod';

/** Response of GET /health: the API is up and can reach Postgres. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('ok'),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
