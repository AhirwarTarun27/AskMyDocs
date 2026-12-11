import { Pool } from 'pg';
import { loadConfig } from './config';

// Processing worker entry point (ADR 0008). Job handlers arrive with the Upload slice;
// until then it only proves it can reach the database.
const config = loadConfig();
const pool = new Pool({ connectionString: config.DATABASE_URL });

await pool.query('select 1');
console.log('worker ready, no job handlers yet');
await pool.end();
