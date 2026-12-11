import { completeVersion, failVersion, startProcessing } from '../data/processing';
import type { Db } from '../platform/db/client';
import { errorName } from '../platform/log';
import { extractPages } from '../platform/pdf';
import type { ProcessingJob } from '../platform/queue';
import { chunkPages } from './chunk';
import { type Embedder, embeddingModel } from './embedder';

// Wording from docs/design.md (Failed state).
const scannedReason =
  "This PDF has no text layer, so it can't be read yet. Upload a PDF with selectable text.";

interface ProcessingDeps {
  db: Db;
  embedder: Embedder;
}

// Embedding in small batches keeps memory flat on large Documents.
const batchSize = 16;

/**
 * Processing (ADR 0008): extracts the text of each page, cuts it into Chunks, embeds them
 * and stores them; the Version ends Ready, or Failed with a reason. Either way its file
 * bytes are deleted (ADR 0007). Logs hold ids, counts and timings only (invariant 6).
 */
async function processVersion(
  { db, embedder }: ProcessingDeps,
  { userId, versionId }: ProcessingJob,
) {
  const startedAt = Date.now();
  const bytes = await startProcessing(db, userId, versionId);
  if (!bytes) return;

  const chunks = chunkPages(await extractPages(bytes), embedder.countTokens);
  if (chunks.length === 0) {
    await failVersion(db, userId, versionId, scannedReason);
    console.log(`version ${versionId} failed: no text layer`);
    return;
  }

  const embeddings: number[][] = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    embeddings.push(...(await embedder.embed(batch.map((c) => c.text))));
  }
  await completeVersion(
    db,
    userId,
    versionId,
    chunks.map((c, i) => ({ ...c, embedding: embeddings[i]! })),
    embeddingModel,
  );
  console.log(
    `version ${versionId} ready: ${chunks.length} chunks in ${Date.now() - startedAt} ms`,
  );
}

const unexpectedReason =
  'Something went wrong while reading this PDF. Delete it and try uploading it again.';

/**
 * The pg-boss handler body: runs processVersion, and on the last attempt marks the Version
 * Failed before throwing, so it never stays Processing for ever.
 */
export async function runProcessingJob(
  deps: ProcessingDeps,
  job: { data: ProcessingJob; retryCount: number; retryLimit: number },
) {
  try {
    await processVersion(deps, job.data);
  } catch (err) {
    const { userId, versionId } = job.data;
    const last = job.retryCount >= job.retryLimit;
    const name = errorName(err);
    console.error(`version ${versionId} attempt ${job.retryCount + 1} threw ${name}`);
    if (last) await failVersion(deps.db, userId, versionId, unexpectedReason);
    // pg-boss stores what the handler throws in its job table, which outlives the Document.
    throw new Error(`Processing threw ${name}`);
  }
}
