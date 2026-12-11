import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  /** Signs session cookies. Better Auth only warns below 32 characters; we refuse. */
  BETTER_AUTH_SECRET: z.string().min(32),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  /** The API's own URL as the browser sees it; Better Auth builds its URLs from it. */
  BETTER_AUTH_URL: z.url().default('http://localhost:4000'),
});

export type Config = z.infer<typeof envSchema>;

/** Reads and validates the environment once, at startup. Empty values count as unset. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const setValues = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  return envSchema.parse(setValues);
}
