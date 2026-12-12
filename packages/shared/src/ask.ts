import { z } from 'zod';

/** Longest Question the API accepts, in characters. */
export const maxQuestionLength = 1000;

/** Body of POST /ask. */
export const askRequestSchema = z.object({
  question: z.string().trim().min(1).max(maxQuestionLength),
});
export type AskRequest = z.infer<typeof askRequestSchema>;

/** A Verified Citation: its quote appears word-for-word in the cited Chunk. */
export const citationSchema = z.object({
  /** The number n of the `[Cn]` marker the Answer text uses for this Citation. */
  marker: z.number().int().positive(),
  documentId: z.number().int(),
  documentName: z.string(),
  page: z.number().int(),
  quote: z.string(),
});
export type Citation = z.infer<typeof citationSchema>;

/**
 * POST /ask answers with newline-delimited JSON, one event per line: `delta` events carry
 * Answer text as it streams, unconfirmed; then exactly one of `answer` (the final text, with
 * only the markers of Verified Citations), `not-found` (show the Not-Found Answer instead of
 * anything streamed) or `error`.
 */
export const askEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('answer'), answer: z.string(), citations: z.array(citationSchema) }),
  z.object({ type: z.literal('not-found') }),
  z.object({ type: z.literal('error'), error: z.string() }),
]);
export type AskEvent = z.infer<typeof askEventSchema>;

/** What the User sees when Retrieval finds nothing relevant or no Citation verifies. */
export const notFoundAnswer = "Your documents don't contain an answer to this.";
