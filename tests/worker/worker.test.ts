import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class MockDurableObject {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

import { createWorkerApp } from '../../src/worker.js';
import { contentCache, createIsolateCache, searchCache } from '../../src/worker/cache.js';
import {
  constantTimeEqual,
  encryptPayload,
  hmacSha256Hex,
  sha256Hex,
} from '../../src/worker/crypto.js';
import { getWorkerConfig, isAllowedOrigin } from '../../src/worker/env.js';
import { createLogger } from '../../src/worker/logger.js';
import { resolveRequestId } from '../../src/worker/middleware.js';
import { checkReplayGuard, ReplayGuard } from '../../src/worker/replayGuard.js';
import {
  blockedIpsRepository,
  buildSafeFtsQuery,
  d1ModulesRepository,
  d1SearchRepository,
  d1TopicsRepository,
  safeJsonParse,
} from '../../src/worker/repositories.js';
import { watermarkContent, watermarkText } from '../../src/worker/watermark.js';

const TEST_SESSION_SECRET = 'a'.repeat(64);
const TEST_IP_SALT = 'b'.repeat(32);

function makeMockEnv(overrides: Partial<Env> = {}): Env {
  const allowAll: RateLimit = {
    limit: vi.fn().mockResolvedValue({ success: true }),
  };

  const mockDb = {
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue(null),
      all: vi.fn().mockResolvedValue({ results: [] }),
      run: vi.fn().mockResolvedValue({ success: true }),
    }),
    batch: vi.fn().mockResolvedValue([
      { results: [] },
      { results: [] },
      { results: [] },
      { results: [] },
      { results: [] },
    ]),
  } as unknown as D1Database;

  const mockReplayGuard = {
    idFromName: vi.fn().mockReturnValue('shard-id'),
    get: vi.fn().mockReturnValue({
      fetch: vi.fn().mockResolvedValue(Response.json({ accepted: true }, { status: 200 })),
    }),
  } as unknown as DurableObjectNamespace;

  return {
    DB: mockDb,
    RL_GLOBAL: allowAll,
    RL_SEARCH: allowAll,
    RL_CFA: allowAll,
    REPLAY_GUARD: mockReplayGuard,
    NODE_ENV: 'production',
    LOG_LEVEL: 'error',
    CORS_ORIGINS: 'https://1lasthour.vercel.app',
    ALLOWED_ORIGIN: 'https://1lasthour.vercel.app',
    ALLOW_VERCEL_PREVIEWS: 'false',
    REPLAY_FAIL_MODE: 'open',
    TOKEN_TTL_MS: '30000',
    SESSION_SECRET: TEST_SESSION_SECRET,
    IP_SALT: TEST_IP_SALT,
    ...overrides,
  } as Env;
}

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0',
  Accept: 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate, br',
};

async function decryptEnvelope(
  envelope: { iv: string; data: string },
  sessionKey: string,
): Promise<any> {
  const enc = new TextEncoder();
  const keyBytes = enc.encode(sessionKey.slice(0, 32).padEnd(32, '0'));
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, [
    'decrypt',
  ]);
  const iv = Uint8Array.from(atob(envelope.iv), (c) => c.charCodeAt(0));
  const data = Uint8Array.from(atob(envelope.data), (c) => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return JSON.parse(new TextDecoder().decode(plain));
}

async function initSession(
  app: ReturnType<typeof createWorkerApp>,
  env: Env,
  ip = '1.2.3.4',
): Promise<{ sessionId: string; expiresAt: number; signature: string; serverTime: number }> {
  const initRes = await app.fetch(
    new Request('https://lasthour-api.example.workers.dev/api/v1/session/init', {
      headers: { ...BROWSER_HEADERS, 'CF-Connecting-IP': ip },
    }),
    env,
  );
  expect(initRes.status).toBe(200);
  return (await initRes.json()) as {
    sessionId: string;
    expiresAt: number;
    signature: string;
    serverTime: number;
  };
}

async function signForPath(
  session: { sessionId: string; signature: string },
  pathWithQuery: string,
  nonce = 'nonce-1',
  timestamp = Date.now().toString(),
) {
  const sig = await hmacSha256Hex(
    session.signature,
    `${session.sessionId}${nonce}${timestamp}${pathWithQuery}`,
  );
  return { nonce, timestamp, sig };
}

describe('Cloudflare Worker comprehensive audit & security suite', () => {
  beforeEach(() => {
    contentCache.clear();
    searchCache.clear();
    blockedIpsRepository.clearCache();
    vi.restoreAllMocks();
  });

  describe('env.ts validation & origin matching', () => {
    it('allows exact prod origin and blocks prefix spoofing & previews', () => {
      const cfg = getWorkerConfig(makeMockEnv());
      expect(isAllowedOrigin('https://1lasthour.vercel.app', cfg)).toBe(true);
      expect(isAllowedOrigin('https://1lasthour.vercel.app/', cfg)).toBe(true);
      expect(isAllowedOrigin('https://1lasthour.vercel.app.evil.com', cfg)).toBe(false);
      expect(
        isAllowedOrigin('https://1lasthour-abc123-adityaxrawals-projects.vercel.app', cfg),
      ).toBe(false);
    });

    it('allows anchored Vercel preview URLs on staging only', () => {
      const cfg = getWorkerConfig(
        makeMockEnv({
          CORS_ORIGINS: 'http://localhost:1223,http://localhost:5173',
          ALLOWED_ORIGIN: 'http://localhost:1223',
          ALLOW_VERCEL_PREVIEWS: 'true',
        }),
      );
      expect(isAllowedOrigin('http://localhost:1223', cfg)).toBe(true);
      expect(isAllowedOrigin('http://localhost:5173', cfg)).toBe(true);
      expect(
        isAllowedOrigin('https://1lasthour-idlu2wbhu-adityaxrawals-projects.vercel.app', cfg),
      ).toBe(true);
      expect(
        isAllowedOrigin(
          'https://1lasthour-idlu2wbhu-adityaxrawals-projects.vercel.app.evil.com',
          cfg,
        ),
      ).toBe(false);
      expect(isAllowedOrigin('https://otherapp-abc-adityaxrawals-projects.vercel.app', cfg)).toBe(
        false,
      );
    });

    it('caches validated config and throws cleanly on invalid env', () => {
      const env = makeMockEnv();
      const first = getWorkerConfig(env);
      const second = getWorkerConfig(env);
      expect(first).toBe(second);

      blockedIpsRepository.clearCache();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => getWorkerConfig(makeMockEnv({ SESSION_SECRET: 'short' }))).toThrow(
        'Invalid Worker environment configuration',
      );
      expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('INVALID_WORKER_ENV'));
    });
  });

  describe('logger.ts structured output & anti-clobber', () => {
    it('emits JSON at proper levels and protects envelope fields from meta clobbering', () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      blockedIpsRepository.clearCache();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const logger = createLogger('debug', 'req-12345678');
      logger.debug({ a: 1 }, 'dbg');
      logger.info({ level: 'fatal', message: 'spoofed' }, 'real');
      logger.warn({ w: true }, 'wrn');
      logger.error({ e: true }, 'err');

      expect(logSpy).toHaveBeenCalledTimes(2);
      const infoObj = JSON.parse(String(logSpy.mock.calls[1]?.[0]));
      expect(infoObj.level).toBe('info');
      expect(infoObj.message).toBe('real');
      expect(infoObj.requestId).toBe('req-12345678');
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(errSpy).toHaveBeenCalledTimes(1);

      const quietLogger = createLogger('error');
      quietLogger.info({}, 'suppressed');
      expect(logSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('cache.ts LRU, TTL, coalescing & pool isolation', () => {
    it('evicts oldest entry, expires stale entries, and coalesces concurrent fetches', async () => {
      vi.useFakeTimers();
      try {
        const c = createIsolateCache(2);
        c.set('a', 1, 10);
        vi.advanceTimersByTime(5);
        c.set('b', 2, 10);
        vi.advanceTimersByTime(5);
        expect(c.get('a')).toBe(1); // refresh 'a' lastAccess
        c.set('c', 3, 10); // evicts 'b'
        expect(c.get('b')).toBeNull();
        expect(c.get('a')).toBe(1);
        expect(c.get('c')).toBe(3);
        expect(c.size()).toBe(2);

        vi.advanceTimersByTime(11_000);
        expect(c.get('a')).toBeNull();

        let calls = 0;
        const fetcher = async () => {
          calls++;
          return 'val';
        };
        const [r1, r2] = await Promise.all([
          c.getOrSet('k', fetcher, 10),
          c.getOrSet('k', fetcher, 10),
        ]);
        expect(r1).toBe('val');
        expect(r2).toBe('val');
        expect(calls).toBe(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps contentCache isolated from searchCache floods', () => {
      contentCache.set('topics:level:1', [{ id: 'qm' }], 60);
      for (let i = 0; i < 150; i++) {
        searchCache.set(`search:1:all:noise-${i}:20:0`, [], 60);
      }
      expect(contentCache.get('topics:level:1')).toEqual([{ id: 'qm' }]);
    });
  });

  describe('crypto.ts & watermark.ts (incl. AUD-03 LaTeX/UI safety)', () => {
    it('handles constantTimeEqual and AES-GCM round-trip', async () => {
      expect(constantTimeEqual('abc', 'abc')).toBe(true);
      expect(constantTimeEqual('abc', 'abd')).toBe(false);
      expect(constantTimeEqual('abc', 'abcd')).toBe(false);

      const sessionKey = '0123456789abcdef'.repeat(4);
      const encrypted = await encryptPayload({ data: { hello: 'world' } }, sessionKey);
      expect(await decryptEnvelope(encrypted, sessionKey)).toEqual({ data: { hello: 'world' } });
    });

    it('skips identity, LaTeX, icon, color, and badge keys when watermarking', () => {
      const wm = watermarkContent(
        {
          id: 'quantitative-methods',
          moduleId: 'tvm-basics',
          losCode: 'LOS 1a',
          title: 'Time Value Of Money',
          latex: '(1 + r) = (1 + i)',
          formulaText: 'A = P + I',
          icon: 'book open',
          iconName: 'Bar Chart',
          color: 'rgb(0, 82, 204)',
          conceptType: 'core concept',
          type: 'formula item',
          text: 'Compounding grows value over time',
        },
        'abcdef1234567890',
      );
      expect(wm.id).toBe('quantitative-methods');
      expect(wm.moduleId).toBe('tvm-basics');
      expect(wm.losCode).toBe('LOS 1a');
      expect(wm.latex).toBe('(1 + r) = (1 + i)');
      expect(wm.formulaText).toBe('A = P + I');
      expect(wm.icon).toBe('book open');
      expect(wm.iconName).toBe('Bar Chart');
      expect(wm.color).toBe('rgb(0, 82, 204)');
      expect(wm.conceptType).toBe('core concept');
      expect(wm.type).toBe('formula item');
      expect(wm.title).toMatch(/[\u200B\u200C]/);
      expect(wm.text).toMatch(/[\u200B\u200C]/);
      expect(watermarkText('SingleWord', 'abcdef1234567890')).toBe('SingleWord');
    });
  });

  describe('repositories.ts (FTS5, JSON parsing, level scope, blocked_ips)', () => {
    it('sanitizes FTS5 queries for AND/OR modes and rejects punctuation-only strings', () => {
      expect(buildSafeFtsQuery('  time value of money  ')).toBe('"time" "value" "of" "money"');
      expect(buildSafeFtsQuery('time value', 'or')).toBe('"time" OR "value"');
      expect(buildSafeFtsQuery('OR NOT NEAR/2 foo* -bar')).toBe(
        '"OR" "NOT" "NEAR/2" "foo" "bar"',
      );
      expect(buildSafeFtsQuery('((())) $$$')).toBeNull();
      expect(buildSafeFtsQuery('   ')).toBeNull();
      expect(buildSafeFtsQuery('P/E ratio')).toBe('"P/E" "ratio"');
      expect(buildSafeFtsQuery('β σ')).toBe('"β" "σ"');
    });

    it('parses valid JSON, passes through objects, and returns null on corrupt JSON', () => {
      expect(safeJsonParse(null)).toBeNull();
      expect(safeJsonParse({ a: 1 })).toEqual({ a: 1 });
      expect(safeJsonParse('["x","y"]')).toEqual(['x', 'y']);
      expect(safeJsonParse('{bad-json')).toBeNull();
    });

    it('fetches topics, topic details, and module content with mixed formula variables', async () => {
      const db = {
        prepare: vi.fn().mockReturnValue({
          bind: vi.fn().mockReturnThis(),
          all: vi.fn().mockResolvedValue({ results: [{ id: 'qm', moduleCount: 11 }] }),
        }),
        batch: vi
          .fn()
          .mockResolvedValueOnce([
            { results: [{ id: 'qm', isPublished: 1 }] },
            { results: [{ id: 'tvm', isPublished: 1 }] },
          ])
          .mockResolvedValueOnce([
            { results: [{ id: 'tvm', topicId: 'qm', isPublished: 1 }] },
            { results: [{ title: 'Quantitative Methods' }] },
            { results: [{ id: 'los-1' }] },
            { results: [{ id: 'c-1', losId: 'los-1', text: 'concept' }] },
            {
              results: [
                { id: 'f-1', losId: 'los-1', name: 'F1', variables: '{"r":"rate"}' },
                { id: 'f-2', losId: 'los-1', name: 'F2', variables: '["a","b"]' },
              ],
            },
          ])
          .mockResolvedValueOnce([
            { results: [] },
            { results: [] },
            { results: [] },
            { results: [] },
            { results: [] },
          ]),
      } as unknown as D1Database;

      expect(await d1TopicsRepository.findByLevel(db, 1)).toEqual([{ id: 'qm', moduleCount: 11 }]);
      const td = await d1TopicsRepository.findByIdWithModules(db, 'qm', 1);
      expect(td?.isPublished).toBe(true);
      expect(td?.modules[0]?.isPublished).toBe(true);

      const mod = await d1ModulesRepository.findByIdWithContent(db, 'qm', 'tvm', 1);
      expect(mod?.topicTitle).toBe('Quantitative Methods');
      expect(mod?.learningOutcomes[0]?.formulas[0]?.variables).toEqual({ r: 'rate' });
      expect(mod?.learningOutcomes[0]?.formulas[1]?.variables).toEqual(['a', 'b']);

      // Level mismatch returns null
      expect(await d1ModulesRepository.findByIdWithContent(db, 'qm', 'tvm', 2)).toBeNull();
    });

    it('merges FTS5 results by bm25 score and falls back to OR for multi-word queries', async () => {
      const batchMock = vi
        .fn()
        // First AND query returns empty
        .mockResolvedValueOnce([{ results: [] }, { results: [] }])
        // OR fallback returns stronger formula + weaker concept
        .mockResolvedValueOnce([
          {
            results: [
              {
                score: -1.0,
                id: 'c-1',
                text: 'CAPM overview',
                conceptType: 'core',
                topicId: 'pm',
                topicTitle: 'PM',
                moduleId: 'm1',
                moduleTitle: 'M1',
                losCode: '1a',
              },
            ],
          },
          {
            results: [
              {
                score: -5.0,
                id: 'f-1',
                name: 'CAPM Formula',
                topicId: 'pm',
                topicTitle: 'PM',
                moduleId: 'm1',
                moduleTitle: 'M1',
                losCode: '1a',
              },
            ],
          },
        ]);

      const db = {
        prepare: vi.fn().mockReturnValue({ bind: vi.fn().mockReturnThis() }),
        batch: batchMock,
      } as unknown as D1Database;

      const results = await d1SearchRepository.search(db, {
        q: 'capm nonexistentword',
        level: 1,
        type: 'all',
        limit: 10,
        offset: 0,
      });
      expect(results.length).toBe(2);
      // Lower bm25 score (-5.0 formula) ranks BEFORE concept (-1.0)
      expect(results[0]?.type).toBe('formula');
      expect(results[1]?.type).toBe('concept');
      expect(batchMock).toHaveBeenCalledTimes(2);
    });

    it('handles blockedIpsRepository caching, TTL query, and unknown-IP guard', async () => {
      const firstMock = vi.fn().mockResolvedValue({ hit: 1 });
      const batchMock = vi.fn().mockResolvedValue([]);
      const db = {
        prepare: vi.fn().mockReturnValue({
          bind: vi.fn().mockReturnThis(),
          first: firstMock,
        }),
        batch: batchMock,
      } as unknown as D1Database;

      expect(await blockedIpsRepository.isBlocked(db, 'unknown', 'hash-u')).toBe(false);
      await blockedIpsRepository.block(db, 'unknown', 'hash-u');
      expect(batchMock).not.toHaveBeenCalled();

      expect(await blockedIpsRepository.isBlocked(db, '1.2.3.4', 'hash-1')).toBe(true);
      expect(await blockedIpsRepository.isBlocked(db, '1.2.3.4', 'hash-1')).toBe(true);
      expect(firstMock).toHaveBeenCalledTimes(1); // served from cache

      await blockedIpsRepository.block(db, '5.6.7.8', 'hash-2');
      expect(batchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('ReplayGuard SQLite Durable Object & fail modes', () => {
    it('enforces method, hashed key format, atomic replay rejection, and pruning', async () => {
      const execCalls: string[] = [];
      const seen = new Set<string>();
      const ctx = {
        blockConcurrencyWhile: async (fn: () => Promise<void>) => fn(),
        storage: {
          sql: {
            exec: (sql: string, key?: string) => {
              execCalls.push(sql);
              if (sql.includes('INSERT OR IGNORE') && key) {
                const existed = seen.has(key);
                seen.add(key);
                return { rowsWritten: existed ? 0 : 1 };
              }
              return { rowsWritten: 0 };
            },
          },
        },
      } as unknown as DurableObjectState;

      const guard = new ReplayGuard(ctx, makeMockEnv());

      const getRes = await guard.fetch(new Request('https://rg/check', { method: 'GET' }));
      expect(getRes.status).toBe(405);

      const badKeyRes = await guard.fetch(
        new Request('https://rg/check', {
          method: 'POST',
          body: JSON.stringify({ key: 'not-a-sha256' }),
        }),
      );
      expect(badKeyRes.status).toBe(400);

      const hashedKey = await sha256Hex('session:ts:sig');
      const r1 = await guard.fetch(
        new Request('https://rg/check', {
          method: 'POST',
          body: JSON.stringify({ key: hashedKey, ttlMs: 60_000 }),
        }),
      );
      const r2 = await guard.fetch(
        new Request('https://rg/check', {
          method: 'POST',
          body: JSON.stringify({ key: hashedKey, ttlMs: 60_000 }),
        }),
      );
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(409);
      expect(execCalls.some((s) => s.includes('DELETE FROM seen_replays'))).toBe(true);
    });

    it('supports fail-closed mode and non-OK DO status logging', async () => {
      blockedIpsRepository.clearCache();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const logger = createLogger('error');
      const env = makeMockEnv({
        REPLAY_GUARD: {
          idFromName: vi.fn().mockReturnValue('shard'),
          get: vi.fn().mockReturnValue({
            fetch: vi.fn().mockResolvedValue(new Response('boom', { status: 500 })),
          }),
        } as unknown as DurableObjectNamespace,
      });

      expect(await checkReplayGuard(env, 'sid', 'k', 60_000, 'closed', logger)).toBe('unavailable');
      expect(await checkReplayGuard(env, 'sid', 'k', 60_000, 'open', logger)).toBe('ok');
      expect(errSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('HTTP routes, security headers, input validation & error handling', () => {
    it('sanitizes x-request-id headers', () => {
      expect(resolveRequestId('valid-req-id-123')).toBe('valid-req-id-123');
      expect(resolveRequestId('bad\nlog\ninjection')).not.toBe('bad\nlog\ninjection');
      expect(resolveRequestId(undefined).length).toBeGreaterThanOrEqual(8);
    });

    it('serves robots.txt cleanly without noindex and sets Vary: Origin on API routes', async () => {
      const app = createWorkerApp();
      const env = makeMockEnv();
      const rob = await app.fetch(new Request('https://w/robots.txt'), env);
      expect(rob.status).toBe(200);
      expect(rob.headers.get('X-Robots-Tag')).toBeNull();
      expect(rob.headers.get('Cache-Control')).toBe('public, max-age=86400');

      const health = await app.fetch(new Request('https://w/api/v1/health'), env);
      expect(health.status).toBe(200);
      expect(health.headers.get('Vary')).toContain('Origin');
      expect(health.headers.get('Access-Control-Allow-Credentials')).toBeNull();
    });

    it('short-circuits OPTIONS preflight without touching RL, D1, or DO', async () => {
      const env = makeMockEnv();
      const app = createWorkerApp();
      const res = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          method: 'OPTIONS',
          headers: { Origin: 'https://1lasthour.vercel.app' },
        }),
        env,
      );
      expect(res.status).toBe(204);
      expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://1lasthour.vercel.app');
      expect(res.headers.get('Access-Control-Allow-Credentials')).toBeNull();
      expect(res.headers.get('Vary')).toContain('Origin');
      expect(env.RL_GLOBAL.limit).not.toHaveBeenCalled();
      expect(env.DB.prepare).not.toHaveBeenCalled();
      expect(env.REPLAY_GUARD.get).not.toHaveBeenCalled();
    });

    it('returns 429 when rate limited and 403 on disallowed origin', async () => {
      const app = createWorkerApp();
      const envRl = makeMockEnv({
        RL_GLOBAL: { limit: vi.fn().mockResolvedValue({ success: false }) },
      });
      const r429 = await app.fetch(
        new Request('https://w/api/v1/session/init', { headers: BROWSER_HEADERS }),
        envRl,
      );
      expect(r429.status).toBe(429);

      const r403 = await app.fetch(
        new Request('https://w/api/v1/health', {
          headers: { Origin: 'https://1lasthour.vercel.app.evil.com' },
        }),
        makeMockEnv(),
      );
      expect(r403.status).toBe(403);
    });

    it('rejects oversized/invalid auth headers and bad HMAC before calling ReplayGuard DO', async () => {
      const env = makeMockEnv();
      const app = createWorkerApp();
      const session = await initSession(app, env);

      // Scientific notation timestamp
      const sciRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': 'n1',
            'X-Timestamp': '1e12',
            'X-Request-Signature': '0'.repeat(64),
          },
        }),
        env,
      );
      expect(sciRes.status).toBe(401);

      // Oversized nonce
      const longRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': 'x'.repeat(200),
            'X-Timestamp': Date.now().toString(),
            'X-Request-Signature': '0'.repeat(64),
          },
        }),
        env,
      );
      expect(longRes.status).toBe(401);

      // Bad HMAC
      const badSigRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': 'n1',
            'X-Timestamp': Date.now().toString(),
            'X-Request-Signature': '0'.repeat(64),
          },
        }),
        env,
      );
      expect(badSigRes.status).toBe(401);
      expect(env.REPLAY_GUARD.get).not.toHaveBeenCalled();
    });

    it('returns private cache header on /api/v1/search and encrypted envelope on /topics', async () => {
      const db = {
        prepare: vi.fn().mockReturnValue({
          bind: vi.fn().mockReturnThis(),
          first: vi.fn().mockResolvedValue(null),
          all: vi.fn().mockResolvedValue({ results: [{ id: 'qm', title: 'Quant Methods' }] }),
          run: vi.fn().mockResolvedValue({ success: true }),
        }),
        batch: vi.fn().mockResolvedValue([{ results: [] }, { results: [] }]),
      } as unknown as D1Database;
      const env = makeMockEnv({ DB: db });
      const app = createWorkerApp();
      const session = await initSession(app, env);

      const sSigned = await signForPath(session, '/api/v1/search?q=capm&level=1', 'ns1');
      const sRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/search?q=capm&level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': sSigned.nonce,
            'X-Timestamp': sSigned.timestamp,
            'X-Request-Signature': sSigned.sig,
          },
        }),
        env,
      );
      expect(sRes.status).toBe(200);
      expect(sRes.headers.get('Cache-Control')).toBe('private, max-age=600');
      expect(sRes.headers.get('Vary')).toContain('Origin');

      const sessionKey = '0123456789abcdef'.repeat(4);
      const tSigned = await signForPath(session, '/api/v1/topics?level=1', 'nt1');
      const tRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': tSigned.nonce,
            'X-Timestamp': tSigned.timestamp,
            'X-Request-Signature': tSigned.sig,
            'X-Session-Key': sessionKey,
          },
        }),
        env,
      );
      expect(tRes.status).toBe(200);
      const dec = await decryptEnvelope(await tRes.json(), sessionKey);
      expect(dec.data[0].id).toBe('qm');
    });

    it('rejects missing clientAcceptEncoding, returns 404 with requestId, and maps DB timeout to 503', async () => {
      const app = createWorkerApp();
      const env = makeMockEnv();
      const botReq = new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
        headers: {
          ...BROWSER_HEADERS,
          'CF-Connecting-IP': '1.2.3.4',
          Origin: 'https://1lasthour.vercel.app',
        },
      });
      Object.defineProperty(botReq, 'cf', { value: { clientAcceptEncoding: '' } });
      expect((await app.fetch(botReq, env)).status).toBe(403);

      const nf = await app.fetch(new Request('https://w/does-not-exist'), env);
      expect(nf.status).toBe(404);
      const nfj = (await nf.json()) as { requestId?: string };
      expect(nfj.requestId).toBeTruthy();

      blockedIpsRepository.clearCache();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const timeoutEnv = makeMockEnv({
        DB: {
          prepare: vi.fn().mockImplementation(() => {
            throw new Error('D1 timeout exceeded');
          }),
          batch: vi.fn(),
        } as unknown as D1Database,
      });
      const r503 = await app.fetch(
        new Request('https://w/api/v1/session/init', {
          headers: { ...BROWSER_HEADERS, 'CF-Connecting-IP': '1.2.3.4' },
        }),
        timeoutEnv,
      );
      expect(r503.status).toBe(503);
      expect(errSpy).toHaveBeenCalled();

      // Honeypot endpoint returns fake empty array
      const hp = await app.fetch(
        new Request('https://w/api/honeypot', {
          headers: { ...BROWSER_HEADERS, 'CF-Connecting-IP': '9.9.9.9' },
        }),
        env,
      );
      expect(hp.status).toBe(200);
      expect(await hp.json()).toEqual({ notes: [] });

      // /health/ready handles DB failure -> 503
      const readyFail = await app.fetch(new Request('https://w/api/v1/health/ready'), timeoutEnv);
      expect(readyFail.status).toBe(503);
    });

    it('returns 409 on replay and fails OPEN (200) on DO outage', async () => {
      const makeDbWithTopics = () =>
        ({
          prepare: vi.fn().mockReturnValue({
            bind: vi.fn().mockReturnThis(),
            first: vi.fn().mockResolvedValue(null),
            all: vi.fn().mockResolvedValue({ results: [{ id: 'qm', title: 'QM' }] }),
            run: vi.fn().mockResolvedValue({ success: true }),
          }),
          batch: vi.fn(),
        }) as unknown as D1Database;

      const app = createWorkerApp();
      const replayEnv = makeMockEnv({
        DB: makeDbWithTopics(),
        REPLAY_GUARD: {
          idFromName: vi.fn().mockReturnValue('shard'),
          get: vi.fn().mockReturnValue({
            fetch: vi.fn().mockResolvedValue(Response.json({ accepted: false }, { status: 409 })),
          }),
        } as unknown as DurableObjectNamespace,
      });
      const session = await initSession(app, replayEnv);
      const s1 = await signForPath(session, '/api/v1/topics?level=1', 'nr1');
      const r409 = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': s1.nonce,
            'X-Timestamp': s1.timestamp,
            'X-Request-Signature': s1.sig,
          },
        }),
        replayEnv,
      );
      expect(r409.status).toBe(409);

      blockedIpsRepository.clearCache();
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const openEnv = makeMockEnv({
        DB: makeDbWithTopics(),
        REPLAY_GUARD: {
          idFromName: vi.fn().mockReturnValue('shard'),
          get: vi.fn().mockReturnValue({
            fetch: vi.fn().mockRejectedValue(new Error('DO daily cap')),
          }),
        } as unknown as DurableObjectNamespace,
      });
      const s2 = await signForPath(session, '/api/v1/topics?level=1', 'nr2');
      const r200 = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': s2.nonce,
            'X-Timestamp': s2.timestamp,
            'X-Request-Signature': s2.sig,
          },
        }),
        openEnv,
      );
      expect(r200.status).toBe(200);
      expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('REPLAY_GUARD_UNAVAILABLE'));
    });
  });
});
