import { z } from 'zod';
import { documentSummarySchema } from './documents';

/** Response of GET /workspace: the signed-in User and their Documents, newest first. */
export const workspaceResponseSchema = z.object({
  user: z.object({ name: z.string(), email: z.email() }),
  documents: z.array(documentSummarySchema),
});

export type WorkspaceResponse = z.infer<typeof workspaceResponseSchema>;
