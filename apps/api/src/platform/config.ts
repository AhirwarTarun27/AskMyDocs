import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  /** Signs session cookies. Better Auth only warns below 32 characters; we refuse. */
  BETTER_AUTH_SECRET: z.string().min(32),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  /** The API's own URL as the browser sees it; Better Auth builds its URLs from it. */
  BETTER_AUTH_URL: z.url().default('http://localhost:4000'),
  /** Upload limits (docs/plan.md defaults). */
  MAX_FILE_MB: z.coerce.number().int().positive().default(10),
  MAX_PAGES: z.coerce.number().int().positive().default(100),
  MAX_DOCUMENTS_PER_USER: z.coerce.number().int().positive().default(10),
  /** Only the API server needs it (it refuses to start without it); the worker and tests do not. */
  GROQ_API_KEY: z.string().optional(),
  /** Answer model, and the backup used when it is rate-limited (docs/research/groq.md). */
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  GROQ_BACKUP_MODEL: z.string().default('openai/gpt-oss-20b'),
  /** Cosine similarity below which a Chunk is not relevant enough to answer from (measured, research note). */
  RELEVANCE_THRESHOLD: z.coerce.number().min(-1).max(1).default(0.6),
});

export type Config = z.infer<typeof envSchema>;

/** Reads and validates the environment once, at startup. Empty values count as unset. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const setValues = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  return envSchema.parse(setValues);
}
