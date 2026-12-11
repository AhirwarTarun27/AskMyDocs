import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
});

export type Config = z.infer<typeof envSchema>;

/** Reads and validates the environment once, at startup. Empty values count as unset. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const setValues = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  return envSchema.parse(setValues);
}
