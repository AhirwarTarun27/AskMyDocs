import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Tests run against the real Postgres, so they need the repo-root .env (not only VITE_ variables).
export default defineConfig(({ mode }) => ({
  test: {
    environment: 'node',
    env: loadEnv(mode, '../..', ''),
  },
}));
