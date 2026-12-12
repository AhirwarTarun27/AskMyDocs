import { Pool } from 'pg';
import { createApp } from './app';
import { groqAnswerModel } from './modules/ask';
import { loadEmbedder } from './modules/processing';
import { loadConfig } from './platform/config';
import { errorName } from './platform/log';
import { runMigrations } from './platform/db/migrate';
import { pgBossQueue, startBoss } from './platform/queue';

const config = loadConfig();
if (!config.GROQ_API_KEY)
  throw new Error('Set GROQ_API_KEY in .env: the API needs it to answer Questions.');
const answerModel = groqAnswerModel({
  apiKey: config.GROQ_API_KEY,
  model: config.GROQ_MODEL,
  backupModel: config.GROQ_BACKUP_MODEL,
});
const pool = new Pool({ connectionString: config.DATABASE_URL });

await runMigrations(pool);
const boss = await startBoss(config.DATABASE_URL);

const server = createApp({
  pool,
  config,
  queue: pgBossQueue(boss),
  answerModel,
  loadEmbedder,
}).listen(config.API_PORT, () => {
  console.log(`api listening on port ${config.API_PORT}`);
  // Load the embedding model now, not on the first Question; a failed load retries then.
  loadEmbedder().catch((err: unknown) =>
    console.error(`embedding model failed to load: ${errorName(err)}`),
  );
});

/** How long Answers still streaming may take to finish once the API is told to stop. */
const drainMs = 25_000;

/**
 * Stops taking requests (idle keep-alive connections close at once), lets those in flight
 * finish, cutting any still open after drainMs, then closes the queue and the pool.
 */
async function shutDown() {
  console.log('api stopping');
  const closed = new Promise((resolve) => server.close(resolve));
  setTimeout(() => server.closeAllConnections(), drainMs).unref();
  await closed;
  await boss.stop();
  await pool.end();
  console.log('api stopped');
  process.exit(0);
}
process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
