import { existsSync } from 'node:fs';
import type { NextConfig } from 'next';

// One .env at the repo root serves every app; Next.js only looks in its own folder.
const rootEnv = '../../.env';
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The shared package ships TypeScript source.
  transpilePackages: ['@askmydocs/shared'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
