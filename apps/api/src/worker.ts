import { Pool } from 'pg';
import type { JobWithMetadata } from 'pg-boss';
import { loadConfig } from './config';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { loadEmbedder } from './processing/embedder';
import { runProcessingJob } from './processing/process-version';
import { type ProcessingJob, processingQueue, startBoss } from './queue';

// Processing worker entry point (ADR 0008): takes one Version at a time off the queue.
const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });
const db = createDb(pool);

await runMigrations(pool);
const embedder = await loadEmbedder();
const boss = await startBoss(config.DATABASE_URL);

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
