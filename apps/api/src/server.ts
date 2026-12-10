import { Pool } from 'pg';
import { createApp } from './app';
import { loadConfig } from './config';
import { runMigrations } from './db/migrate';

const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });

await runMigrations(pool);

createApp({ pool, webOrigin: config.WEB_ORIGIN }).listen(config.API_PORT, () => {
  console.log(`api listening on port ${config.API_PORT}`);
});
