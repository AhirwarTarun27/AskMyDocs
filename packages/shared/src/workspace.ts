import { z } from 'zod';

/** Response of GET /workspace: the signed-in User and their Documents, newest first. */
export const workspaceResponseSchema = z.object({
  user: z.object({ name: z.string(), email: z.email() }),
  documents: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
});

export type WorkspaceResponse = z.infer<typeof workspaceResponseSchema>;
