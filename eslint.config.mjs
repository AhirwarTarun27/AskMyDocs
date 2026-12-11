// @ts-check
// Lint config for apps/api and packages/shared. apps/web has its own (Next.js) config.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(globalIgnores(['apps/web/**', '**/dist/**', '**/coverage/**']), {
  files: ['**/*.{js,mjs,ts}'],
  extends: [js.configs.recommended, tseslint.configs.recommended],
  rules: {
    // A leading underscore marks an argument a signature needs but the body does not,
    // e.g. `next` in an Express error handler, which Express spots by its four arguments.
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  },
});
