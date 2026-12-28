import { z } from 'zod';

const workerVarsSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  CORS_ORIGINS: z
    .string()
    .min(1)
    .transform(
      (v) =>
        new Set(
          v
            .split(',')
            .map((o) => o.trim().replace(/\/+$/, ''))
            .filter(Boolean),
        ),
    ),
  ALLOWED_ORIGIN: z
    .string()
    .url()
    .transform((v) => v.replace(/\/+$/, '')),
  ALLOW_VERCEL_PREVIEWS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  REPLAY_FAIL_MODE: z.enum(['open', 'closed']).default('open'),
  TOKEN_TTL_MS: z.coerce.number().int().min(5000).default(30000),
  SESSION_SECRET: z.string().min(32),
  IP_SALT: z.string().min(16),
});

export type ValidatedWorkerConfig = z.infer<typeof workerVarsSchema>;

const configCache = new WeakMap<Env, ValidatedWorkerConfig>();

/**
 * Lazily validates Worker vars and secrets against Zod.
 * Avoids top-level process.env reads / process.exit() which crash Workers isolates.
 */
export function getWorkerConfig(env: Env): ValidatedWorkerConfig {
  const cached = configCache.get(env);
  if (cached) return cached;

  const parsed = workerVarsSchema.safeParse({
    NODE_ENV: env.NODE_ENV,
    LOG_LEVEL: env.LOG_LEVEL,
    CORS_ORIGINS: env.CORS_ORIGINS,
    ALLOWED_ORIGIN: env.ALLOWED_ORIGIN,
    ALLOW_VERCEL_PREVIEWS: env.ALLOW_VERCEL_PREVIEWS,
    REPLAY_FAIL_MODE: env.REPLAY_FAIL_MODE,
    TOKEN_TTL_MS: env.TOKEN_TTL_MS,
    SESSION_SECRET: env.SESSION_SECRET,
    IP_SALT: env.IP_SALT,
  });

  if (!parsed.success) {
    console.error(
      JSON.stringify({
        level: 'fatal',
        event: 'INVALID_WORKER_ENV',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        timestamp: new Date().toISOString(),
      }),
    );
    throw new Error('Invalid Worker environment configuration');
  }

  configCache.set(env, parsed.data);
  return parsed.data;
}

/**
 * Exact anchored regex for Vercel preview deployments of adityaxrawals-projects/1lasthour.
 * Only honored when ALLOW_VERCEL_PREVIEWS === 'true' (staging only).
 */
const VERCEL_PREVIEW_ORIGIN_RE =
  /^https:\/\/1lasthour-[a-z0-9-]+-adityaxrawals-projects\.vercel\.app$/;

export function isAllowedOrigin(origin: string, config: ValidatedWorkerConfig): boolean {
  const normalized = origin.replace(/\/+$/, '');
  if (config.CORS_ORIGINS.has(normalized)) return true;
  if (normalized === config.ALLOWED_ORIGIN) return true;
  if (config.ALLOW_VERCEL_PREVIEWS && VERCEL_PREVIEW_ORIGIN_RE.test(normalized)) return true;
  return false;
}
