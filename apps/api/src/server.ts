import { Pool } from 'pg';
import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });

createApp({ pool }).listen(config.API_PORT, () => {
  console.log(`api listening on port ${config.API_PORT}`);
});
