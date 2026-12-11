import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('treats empty values, as copied from .env.example, as unset', () => {
    const config = loadConfig({ DATABASE_URL: 'postgres://db/app', API_PORT: '', WEB_ORIGIN: '' });

    expect(config).toEqual({
      DATABASE_URL: 'postgres://db/app',
      API_PORT: 4000,
      WEB_ORIGIN: 'http://localhost:3000',
    });
  });
});
