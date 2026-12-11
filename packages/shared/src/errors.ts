import { z } from 'zod';

/** Body of every refusal or failure from the API: a message the User can read. */
export const apiErrorSchema = z.object({ error: z.string() });
export type ApiError = z.infer<typeof apiErrorSchema>;
