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
    });
  });

  it('refuses a missing or short session secret', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://db/app' })).toThrow();
    expect(() =>
      loadConfig({ DATABASE_URL: 'postgres://db/app', BETTER_AUTH_SECRET: 'short' }),
    ).toThrow();
  });
});
