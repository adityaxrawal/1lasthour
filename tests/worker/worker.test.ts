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
import { isolateCache } from '../../src/worker/cache.js';
import { constantTimeEqual, encryptPayload, hmacSha256Hex } from '../../src/worker/crypto.js';
import { getWorkerConfig, isAllowedOrigin } from '../../src/worker/env.js';
import { buildSafeFtsQuery, blockedIpsRepository } from '../../src/worker/repositories.js';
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

describe('Cloudflare Worker unit & security suite', () => {
  beforeEach(() => {
    isolateCache.clear();
    blockedIpsRepository.clearCache();
    vi.restoreAllMocks();
  });

  describe('Origin validation (production vs staging preview gating)', () => {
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
  });

  describe('FTS5 query sanitizer', () => {
    it('quotes tokens safely and rejects empty/punctuation-only queries', () => {
      expect(buildSafeFtsQuery('  time value of money  ')).toBe('"time" "value" "of" "money"');
      expect(buildSafeFtsQuery('OR NOT NEAR/2 foo* -bar')).toBe(
        '"OR" "NOT" "NEAR/2" "foo" "bar"',
      );
      expect(buildSafeFtsQuery('((())) $$$')).toBeNull();
      expect(buildSafeFtsQuery('   ')).toBeNull();
      expect(buildSafeFtsQuery('a'.repeat(180))).toBe(`"${'a'.repeat(180)}"`);
    });

    it('preserves slash and Greek finance symbols', () => {
      expect(buildSafeFtsQuery('P/E ratio')).toBe('"P/E" "ratio"');
      expect(buildSafeFtsQuery('β σ')).toBe('"β" "σ"');
    });
  });

  describe('Crypto & Watermark parity', () => {
    it('performs constant-time equality and AES-GCM round-trip compatible with signedFetch.js', async () => {
      expect(constantTimeEqual('abc', 'abc')).toBe(true);
      expect(constantTimeEqual('abc', 'abd')).toBe(false);
      expect(constantTimeEqual('abc', 'abcd')).toBe(false);

      const sessionKey = '0123456789abcdef'.repeat(4);
      const encrypted = await encryptPayload({ data: { hello: 'world' } }, sessionKey);
      const decrypted = await decryptEnvelope(encrypted, sessionKey);
      expect(decrypted).toEqual({ data: { hello: 'world' } });
    });

    it('skips identity keys when watermarking content', () => {
      const wm = watermarkContent(
        { id: 'quantitative-methods', title: 'Time Value Of Money', moduleId: 'tvm-basics' },
        'abcdef1234567890',
      );
      expect(wm.id).toBe('quantitative-methods');
      expect(wm.moduleId).toBe('tvm-basics');
      expect(wm.title).toMatch(/[\u200B\u200C]/);
      expect(watermarkText('SingleWord', 'abcdef1234567890')).toBe('SingleWord');
    });
  });

  describe('HTTP middleware, CORS preflight, and ReplayGuard fail-open', () => {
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
      expect(res.headers.get('Access-Control-Allow-Credentials')).toBe('true');
      expect(res.headers.get('Vary')).toContain('Origin');
      expect(env.RL_GLOBAL.limit).not.toHaveBeenCalled();
      expect(env.DB.prepare).not.toHaveBeenCalled();
      expect(env.REPLAY_GUARD.get).not.toHaveBeenCalled();
    });

    it('rejects disallowed origin with 403', async () => {
      const env = makeMockEnv();
      const app = createWorkerApp();
      const res = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/health', {
          headers: { Origin: 'https://1lasthour.vercel.app.evil.com' },
        }),
        env,
      );
      expect(res.status).toBe(403);
    });

    it('returns 409 on ReplayGuard replay and fails OPEN (200) on DO outage', async () => {
      const topicRow = { id: 'qm', level: 1, title: 'Quantitative Methods', moduleCount: 11 };
      const makeDbWithTopics = () =>
        ({
          prepare: vi.fn().mockReturnValue({
            bind: vi.fn().mockReturnThis(),
            first: vi.fn().mockResolvedValue(null),
            all: vi.fn().mockResolvedValue({ results: [topicRow] }),
            run: vi.fn().mockResolvedValue({ success: true }),
          }),
          batch: vi.fn(),
        }) as unknown as D1Database;

      // 1. Replay -> 409
      const replayEnv = makeMockEnv({
        DB: makeDbWithTopics(),
        REPLAY_GUARD: {
          idFromName: vi.fn().mockReturnValue('shard'),
          get: vi.fn().mockReturnValue({
            fetch: vi.fn().mockResolvedValue(Response.json({ accepted: false }, { status: 409 })),
          }),
        } as unknown as DurableObjectNamespace,
      });

      const app = createWorkerApp();
      const initRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/session/init', {
          headers: { ...BROWSER_HEADERS, 'CF-Connecting-IP': '1.2.3.4' },
        }),
        replayEnv,
      );
      expect(initRes.status).toBe(200);
      const session = (await initRes.json()) as {
        sessionId: string;
        expiresAt: number;
        signature: string;
        serverTime: number;
      };
      expect(session.sessionId.split('.').length).toBe(4);
      expect(typeof session.serverTime).toBe('number');

      const { nonce, timestamp, sig } = await signForPath(session, '/api/v1/topics?level=1');
      const replayRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': nonce,
            'X-Timestamp': timestamp,
            'X-Request-Signature': sig,
          },
        }),
        replayEnv,
      );
      expect(replayRes.status).toBe(409);

      // 2. DO throws -> fails OPEN (200) and logs REPLAY_GUARD_UNAVAILABLE
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const failOpenEnv = makeMockEnv({
        DB: makeDbWithTopics(),
        REPLAY_GUARD: {
          idFromName: vi.fn().mockReturnValue('shard'),
          get: vi.fn().mockReturnValue({
            fetch: vi.fn().mockRejectedValue(new Error('DO daily limit exceeded')),
          }),
        } as unknown as DurableObjectNamespace,
      });

      const signed2 = await signForPath(session, '/api/v1/topics?level=1', 'nonce-2');
      const openRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
          headers: {
            ...BROWSER_HEADERS,
            'CF-Connecting-IP': '1.2.3.4',
            Origin: 'https://1lasthour.vercel.app',
            'X-Requested-With': 'XMLHttpRequest',
            'X-Session-Id': session.sessionId,
            'X-Nonce': signed2.nonce,
            'X-Timestamp': signed2.timestamp,
            'X-Request-Signature': signed2.sig,
          },
        }),
        failOpenEnv,
      );
      expect(openRes.status).toBe(200);
      expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('REPLAY_GUARD_UNAVAILABLE'));
    });

    it('rejects missing clientAcceptEncoding when Cloudflare cf metadata is present', async () => {
      const env = makeMockEnv();
      const app = createWorkerApp();
      const req = new Request('https://lasthour-api.example.workers.dev/api/v1/topics?level=1', {
        headers: {
          ...BROWSER_HEADERS,
          'CF-Connecting-IP': '1.2.3.4',
          Origin: 'https://1lasthour.vercel.app',
        },
      });
      // Simulate Cloudflare overwriting Accept-Encoding while clientAcceptEncoding is empty
      Object.defineProperty(req, 'cf', { value: { clientAcceptEncoding: '' } });

      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      expect(env.REPLAY_GUARD.get).not.toHaveBeenCalled();
    });

    it('blocks unauthenticated bad HMAC BEFORE calling ReplayGuard DO', async () => {
      const env = makeMockEnv();
      const app = createWorkerApp();
      const initRes = await app.fetch(
        new Request('https://lasthour-api.example.workers.dev/api/v1/session/init', {
          headers: { ...BROWSER_HEADERS, 'CF-Connecting-IP': '1.2.3.4' },
        }),
        env,
      );
      const session = (await initRes.json()) as { sessionId: string; signature: string };

      const badRes = await app.fetch(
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
      expect(badRes.status).toBe(401);
      expect(env.REPLAY_GUARD.get).not.toHaveBeenCalled();
    });
  });
});
