import { z } from 'zod';

/** Where a Version is in Processing. */
export const versionStatusSchema = z.enum(['queued', 'processing', 'ready', 'failed']);
export type VersionStatus = z.infer<typeof versionStatusSchema>;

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

/** Response of POST /documents. */
export const uploadResponseSchema = z.object({ document: documentSummarySchema });
export type UploadResponse = z.infer<typeof uploadResponseSchema>;

/** Response of GET /documents/:id. */
export const documentResponseSchema = z.object({ document: documentSummarySchema });
export type DocumentResponse = z.infer<typeof documentResponseSchema>;
