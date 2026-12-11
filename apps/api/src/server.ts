import { Pool } from 'pg';
import { createApp } from './app';
import { loadConfig } from './platform/config';
import { runMigrations } from './platform/db/migrate';
import { pgBossQueue, startBoss } from './platform/queue';

const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });

await runMigrations(pool);
const boss = await startBoss(config.DATABASE_URL);

createApp({ pool, config, queue: pgBossQueue(boss) }).listen(config.API_PORT, () => {
  console.log(`api listening on port ${config.API_PORT}`);
});
