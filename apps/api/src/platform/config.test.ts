import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

const secret = 'x'.repeat(32);

describe('loadConfig', () => {
  it('treats empty values, as copied from .env.example, as unset', () => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://db/app',
      BETTER_AUTH_SECRET: secret,
      API_PORT: '',
      WEB_ORIGIN: '',
      BETTER_AUTH_URL: '',
    });

    expect(config).toEqual({
      DATABASE_URL: 'postgres://db/app',
      BETTER_AUTH_SECRET: secret,
      API_PORT: 4000,
      WEB_ORIGIN: 'http://localhost:3000',
      BETTER_AUTH_URL: 'http://localhost:4000',
      MAX_FILE_MB: 10,
      MAX_PAGES: 100,
      MAX_DOCUMENTS_PER_USER: 10,
      GROQ_MODEL: 'openai/gpt-oss-120b',
      GROQ_BACKUP_MODEL: 'openai/gpt-oss-20b',
      RELEVANCE_THRESHOLD: 0.5,
    });
  });

  it('refuses a missing or short session secret', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://db/app' })).toThrow();
    expect(() =>
      loadConfig({ DATABASE_URL: 'postgres://db/app', BETTER_AUTH_SECRET: 'short' }),
    ).toThrow();
  });
});
