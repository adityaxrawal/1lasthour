import { Hono } from 'hono';
import { z } from 'zod';
import { isolateCache } from './worker/cache.js';
import { hmacSha256Hex } from './worker/crypto.js';
import { getWorkerConfig, isAllowedOrigin } from './worker/env.js';
import { createLogger } from './worker/logger.js';
import {
  buildRequestMeta,
  checkBotHeaders,
  checkRateLimit,
  generateFingerprintHash,
  verifyBrowserSession,
} from './worker/middleware.js';
import { ReplayGuard } from './worker/replayGuard.js';
import {
  blockedIpsRepository,
  d1ModulesRepository,
  d1SearchRepository,
  d1TopicsRepository,
} from './worker/repositories.js';
import { sendSecureResponse } from './worker/response.js';

export { ReplayGuard };

const ROBOTS_TXT = `User-agent: *
Disallow: /api/
Disallow: /data/

User-agent: GPTBot
Disallow: /

User-agent: anthropic-ai
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: ia_archiver
Disallow: /

User-agent: Googlebot
Crawl-delay: 10
`;

const ALLOWED_CORS_HEADERS = [
  'Content-Type',
  'X-Session-Id',
  'X-Nonce',
  'X-Timestamp',
  'X-Request-Signature',
  'X-Session-Key',
  'X-Requested-With',
].join(', ');

const CONTENT_CACHE_TTL_SECONDS = 86_400; // 24h
const SEARCH_CACHE_TTL_SECONDS = 600; // 10m
const SESSION_TTL_MS = 60_000; // 60s

const levelSchema = z.object({
  level: z.coerce.number().int().min(1).max(3),
});

const topicIdSchema = z.string().regex(/^[a-z0-9-]+$/, 'Invalid topic ID format');
const moduleIdSchema = z.string().regex(/^[a-z0-9-]+$/, 'Invalid module ID format');

const searchSchema = z.object({
  q: z.string().min(1).max(200),
  level: z.coerce.number().int().min(1).max(3).default(1),
  type: z.enum(['concept', 'formula', 'all']).default('all'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

function applySecurityHeaders(headers: Headers, isSearchResponse = false): void {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'",
  );
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  if (!isSearchResponse) {
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    headers.set('Pragma', 'no-cache');
  }
}

export function createWorkerApp() {
  const app = new Hono<{ Bindings: Env }>();

  // ── Global CORS + Security Headers + OPTIONS Short-Circuit ────────────────
  // Short-circuits OPTIONS preflights BEFORE rate limiting, D1, or ReplayGuard DO
  // so preflights never consume free-tier DB/DO quota.
  app.use('*', async (c, next) => {
    const config = getWorkerConfig(c.env);
    const origin = c.req.header('origin');
    const url = new URL(c.req.url);
    const isSearch = url.pathname === '/api/v1/search';

    if (origin && !isAllowedOrigin(origin, config)) {
      const res = c.json({ error: 'Not allowed by CORS' }, 403);
      applySecurityHeaders(res.headers, isSearch);
      res.headers.set('Vary', 'Origin');
      return res;
    }

    if (c.req.method === 'OPTIONS') {
      const res = new Response(null, { status: 204 });
      if (origin) {
        res.headers.set('Access-Control-Allow-Origin', origin);
        res.headers.set('Access-Control-Allow-Credentials', 'true');
      }
      res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.headers.set('Access-Control-Allow-Headers', ALLOWED_CORS_HEADERS);
      res.headers.set('Access-Control-Max-Age', '86400');
      res.headers.set('Vary', 'Origin');
      applySecurityHeaders(res.headers, isSearch);
      return res;
    }

    await next();

    if (origin) {
      c.res.headers.set('Access-Control-Allow-Origin', origin);
      c.res.headers.set('Access-Control-Allow-Credentials', 'true');
      c.res.headers.append('Vary', 'Origin');
    }
    applySecurityHeaders(c.res.headers, isSearch);
    return undefined;
  });

  // ── Public static robots.txt ──────────────────────────────────────────────
  app.get('/robots.txt', (c) => {
    return c.text(ROBOTS_TXT, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
  });

  // ── Honeypot (persists hashed IP to D1 blocked_ips) ───────────────────────
  app.get('/api/honeypot', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlRes = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlRes) return rlRes;

    await blockedIpsRepository.block(c.env.DB, meta.ipHash);
    logger.warn({ ipHash: meta.ipHash, event: 'HONEYPOT_HIT' }, 'Honeypot triggered — IP blocked');

    return c.json({ notes: [] }, 200);
  });

  // ── Health probes (exempt from rejectBots & blocked_ips) ──────────────────
  app.get('/api/v1/health', (c) => {
    return c.json({ status: 'ok', timestamp: new Date().toISOString() }, 200);
  });

  app.get('/api/v1/health/ready', async (c) => {
    try {
      await c.env.DB.prepare('SELECT 1').first();
      return c.json(
        {
          status: 'ready',
          database: 'ok',
          replayGuard: 'configured',
          timestamp: new Date().toISOString(),
        },
        200,
      );
    } catch {
      return c.json(
        {
          status: 'degraded',
          database: 'error',
          timestamp: new Date().toISOString(),
        },
        503,
      );
    }
  });

  // ── Stateless HMAC Session Init ───────────────────────────────────────────
  app.get('/api/v1/session/init', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlRes = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlRes) return rlRes;

    if (await blockedIpsRepository.isBlocked(c.env.DB, meta.ipHash)) {
      logger.warn({ ipHash: meta.ipHash, event: 'BLOCKED_IP_REJECTED' }, 'Blocked IP rejected');
      return c.json({ error: 'Forbidden' }, 403);
    }

    const uuid = crypto.randomUUID();
    const serverTime = Date.now();
    const expiresAt = serverTime + SESSION_TTL_MS;
    const fpHash = await generateFingerprintHash(c);
    const proof = await hmacSha256Hex(config.SESSION_SECRET, `${uuid}.${expiresAt}.${fpHash}`);
    const sessionId = `${uuid}.${expiresAt}.${fpHash}.${proof}`;
    const signature = await hmacSha256Hex(config.SESSION_SECRET, sessionId);

    return c.json({ sessionId, expiresAt, signature, serverTime }, 200);
  });

  // ── GET /api/v1/topics?level=1 ────────────────────────────────────────────
  app.get('/api/v1/topics', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlGlobal = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlGlobal) return rlGlobal;
    const rlCfa = await checkRateLimit(c.env.RL_CFA, meta.ipHash, c);
    if (rlCfa) return rlCfa;

    if (await blockedIpsRepository.isBlocked(c.env.DB, meta.ipHash)) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const botRes = checkBotHeaders(c, meta);
    if (botRes) return botRes;

    const sessionRes = await verifyBrowserSession(c, meta);
    if (sessionRes) return sessionRes;

    const parsed = levelSchema.safeParse({ level: c.req.query('level') });
    if (!parsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: "Query parameter 'level' is required and must be 1, 2, or 3",
          fields: parsed.error.flatten().fieldErrors,
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const cacheKey = `topics:level:${parsed.data.level}`;
    const topics = await isolateCache.getOrSet(
      cacheKey,
      () => d1TopicsRepository.findByLevel(c.env.DB, parsed.data.level),
      CONTENT_CACHE_TTL_SECONDS,
    );

    return sendSecureResponse(c, topics, logger, meta.ipHash, {
      total: topics.length,
      level: parsed.data.level,
    });
  });

  // ── GET /api/v1/topics/:topicId?level=1 ───────────────────────────────────
  app.get('/api/v1/topics/:topicId', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlGlobal = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlGlobal) return rlGlobal;
    const rlCfa = await checkRateLimit(c.env.RL_CFA, meta.ipHash, c);
    if (rlCfa) return rlCfa;

    if (await blockedIpsRepository.isBlocked(c.env.DB, meta.ipHash)) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const botRes = checkBotHeaders(c, meta);
    if (botRes) return botRes;

    const sessionRes = await verifyBrowserSession(c, meta);
    if (sessionRes) return sessionRes;

    const topicIdParsed = topicIdSchema.safeParse(c.req.param('topicId'));
    if (!topicIdParsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Invalid topic ID in path',
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const levelParsed = levelSchema.safeParse({ level: c.req.query('level') });
    if (!levelParsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: "Query parameter 'level' is required and must be 1, 2, or 3",
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const cacheKey = `topic:${topicIdParsed.data}:level:${levelParsed.data.level}`;
    const topic = await isolateCache.getOrSet(
      cacheKey,
      () =>
        d1TopicsRepository.findByIdWithModules(
          c.env.DB,
          topicIdParsed.data,
          levelParsed.data.level,
        ),
      CONTENT_CACHE_TTL_SECONDS,
    );

    if (!topic) {
      return c.json(
        {
          error: 'NOT_FOUND',
          message: `Topic '${topicIdParsed.data}' not found for level ${levelParsed.data.level}`,
          requestId,
          timestamp: new Date().toISOString(),
        },
        404,
      );
    }

    return sendSecureResponse(c, topic, logger, meta.ipHash);
  });

  // ── GET /api/v1/topics/:topicId/modules/:moduleId?level=1 ─────────────────
  app.get('/api/v1/topics/:topicId/modules/:moduleId', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlGlobal = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlGlobal) return rlGlobal;
    const rlCfa = await checkRateLimit(c.env.RL_CFA, meta.ipHash, c);
    if (rlCfa) return rlCfa;

    if (await blockedIpsRepository.isBlocked(c.env.DB, meta.ipHash)) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const botRes = checkBotHeaders(c, meta);
    if (botRes) return botRes;

    const sessionRes = await verifyBrowserSession(c, meta);
    if (sessionRes) return sessionRes;

    const topicIdParsed = topicIdSchema.safeParse(c.req.param('topicId'));
    const moduleIdParsed = moduleIdSchema.safeParse(c.req.param('moduleId'));
    if (!topicIdParsed.success || !moduleIdParsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Invalid path parameters',
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const levelParsed = levelSchema.safeParse({ level: c.req.query('level') });
    if (!levelParsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: "Query parameter 'level' is required and must be 1, 2, or 3",
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const cacheKey = `module:${topicIdParsed.data}:${moduleIdParsed.data}:level:${levelParsed.data.level}`;
    const mod = await isolateCache.getOrSet(
      cacheKey,
      () =>
        d1ModulesRepository.findByIdWithContent(c.env.DB, topicIdParsed.data, moduleIdParsed.data),
      CONTENT_CACHE_TTL_SECONDS,
    );

    if (!mod) {
      return c.json(
        {
          error: 'NOT_FOUND',
          message: `Module '${moduleIdParsed.data}' not found in topic '${topicIdParsed.data}'`,
          requestId,
          timestamp: new Date().toISOString(),
        },
        404,
      );
    }

    return sendSecureResponse(c, mod, logger, meta.ipHash);
  });

  // ── GET /api/v1/search?q=...&level=1&type=all&limit=20&offset=0 ───────────
  app.get('/api/v1/search', async (c) => {
    const config = getWorkerConfig(c.env);
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const logger = createLogger(config.LOG_LEVEL, requestId);
    const meta = await buildRequestMeta(c, config, logger, requestId);

    const rlGlobal = await checkRateLimit(c.env.RL_GLOBAL, meta.ipHash, c);
    if (rlGlobal) return rlGlobal;
    const rlSearch = await checkRateLimit(c.env.RL_SEARCH, meta.ipHash, c);
    if (rlSearch) return rlSearch;

    if (await blockedIpsRepository.isBlocked(c.env.DB, meta.ipHash)) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const botRes = checkBotHeaders(c, meta);
    if (botRes) return botRes;

    const sessionRes = await verifyBrowserSession(c, meta);
    if (sessionRes) return sessionRes;

    const parsed = searchSchema.safeParse({
      q: c.req.query('q'),
      level: c.req.query('level'),
      type: c.req.query('type'),
      limit: c.req.query('limit'),
      offset: c.req.query('offset'),
    });

    if (!parsed.success) {
      return c.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Invalid search parameters',
          fields: parsed.error.flatten().fieldErrors,
          requestId,
          timestamp: new Date().toISOString(),
        },
        400,
      );
    }

    const { q, level, type, limit, offset } = parsed.data;
    const cacheKey = `search:${level}:${type}:${q.toLowerCase()}:${limit}:${offset}`;
    const results = await isolateCache.getOrSet(
      cacheKey,
      () => d1SearchRepository.search(c.env.DB, { q, level, type, limit, offset }),
      SEARCH_CACHE_TTL_SECONDS,
    );

    const res = c.json(
      {
        data: results,
        meta: { total: results.length, limit, offset, query: q },
      },
      200,
    );
    res.headers.set('Cache-Control', 'public, max-age=600');
    return res;
  });

  // ── 404 & Error Handler ───────────────────────────────────────────────────
  app.notFound((c) => {
    return c.json(
      {
        error: 'NOT_FOUND',
        message: 'Route not found',
        timestamp: new Date().toISOString(),
      },
      404,
    );
  });

  app.onError((err, c) => {
    const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
    const message = err instanceof Error ? err.message : String(err);

    console.error(
      JSON.stringify({
        level: 'error',
        event: 'UNHANDLED_ERROR',
        requestId,
        error: message,
        timestamp: new Date().toISOString(),
      }),
    );

    if (message.includes('UNIQUE constraint failed')) {
      return c.json(
        {
          error: 'CONFLICT',
          message: 'Resource already exists',
          requestId,
          timestamp: new Date().toISOString(),
        },
        409,
      );
    }

    return c.json(
      {
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        requestId,
        timestamp: new Date().toISOString(),
      },
      500,
    );
  });

  return app;
}

const app = createWorkerApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
