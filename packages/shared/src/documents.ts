import { z } from 'zod';

/** Where a Version is in Processing. */
export const versionStatuses = ['queued', 'processing', 'ready', 'failed'] as const;
export const versionStatusSchema = z.enum(versionStatuses);
/** Statuses of a Version still on its way to Ready or Failed. */
export const inProgressStatuses: readonly z.infer<typeof versionStatusSchema>[] = [
  'queued',
  'processing',
];

/** A Document as the list shows it: its Latest Version's status, and why it failed if it did. */
export const documentSummarySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  status: versionStatusSchema,
  failureReason: z.string().nullable(),
  /** Pages in the Latest Version's PDF. */
  pageCount: z.number().int(),
  createdAt: z.iso.datetime(),
});
export type DocumentSummary = z.infer<typeof documentSummarySchema>;

/** Response of POST /documents and GET /documents/:id. */
export const documentResponseSchema = z.object({ document: documentSummarySchema });
export type DocumentResponse = z.infer<typeof documentResponseSchema>;
