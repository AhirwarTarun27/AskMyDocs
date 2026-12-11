// @ts-check
// Lint config for apps/api and packages/shared. apps/web has its own (Next.js) config.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(globalIgnores(['apps/web/**', '**/dist/**', '**/coverage/**']), {
  files: ['**/*.{js,mjs,ts}'],
  extends: [js.configs.recommended, tseslint.configs.recommended],
});
