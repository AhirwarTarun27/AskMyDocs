import { Pool } from 'pg';
import { createApp } from './app';
import { groqAnswerModel } from './modules/ask';
import { loadEmbedder } from './modules/processing';
import { loadConfig } from './platform/config';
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

createApp({ pool, config, queue: pgBossQueue(boss), answerModel, loadEmbedder }).listen(
  config.API_PORT,
  () => {
    console.log(`api listening on port ${config.API_PORT}`);
  },
);
