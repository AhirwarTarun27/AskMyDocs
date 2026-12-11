import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Studio needs DATABASE_URL; generating migrations does not, so a missing .env is fine.
const envFile = '../../.env';
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Generates migration files and runs Studio; migrations are applied by src/platform/db/migrate.ts.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/platform/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
