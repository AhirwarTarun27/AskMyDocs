import { Pool } from 'pg';
import type { JobWithMetadata } from 'pg-boss';
import { loadConfig } from './platform/config';
import { createDb } from './platform/db/client';
import { runMigrations } from './platform/db/migrate';
import { loadEmbedder } from './processing/embedder';
import { runProcessingJob } from './processing/process-version';
import { type ProcessingJob, processingQueue, startBoss } from './platform/queue';

// Processing worker entry point (ADR 0008): takes one Version at a time off the queue.
const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);

// The model load does not need the database, so it runs alongside the other steps.
const [embedder, boss] = await Promise.all([
  loadEmbedder(),
  runMigrations(pool).then(() => startBoss(config.DATABASE_URL)),
]);

await boss.work(
  processingQueue,
  { includeMetadata: true },
  async ([job]: JobWithMetadata<ProcessingJob>[]) => {
    if (job) await runProcessingJob({ db, embedder }, job);
  },
);
console.log('worker ready');

async function shutDown() {
  await boss.stop(); // Waits for the job in hand to finish.
  await pool.end();
  process.exit(0);
}
process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
