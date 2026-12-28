import type { Context } from 'hono';
import { constantTimeEqual, hashIp, hmacSha256Hex, sha256Hex } from './crypto.js';
import { isAllowedOrigin, type ValidatedWorkerConfig } from './env.js';
import { checkReplayGuard } from './replayGuard.js';
import type { WorkerLogger } from './logger.js';

const SUSPICIOUS_UA_PATTERNS = [
  /postman/i,
  /curl/i,
  /wget/i,
  /python-requests/i,
  /axios/i,
  /headlesschrome/i,
  /phantomjs/i,
  /selenium/i,
  /playwright/i,
  /scrapy/i,
  /mechanize/i,
  /go-http-client/i,
  /^$/,
];

export interface WorkerRequestMeta {
  config: ValidatedWorkerConfig;
  logger: WorkerLogger;
  ip: string;
  ipHash: string;
  requestId: string;
}

const TIMESTAMP_MS_RE = /^\d{13}$/;
const HEX_64_RE = /^[0-9a-f]{64}$/;
const REQUEST_ID_RE = /^[a-zA-Z0-9-]{8,64}$/;
const MAX_SESSION_ID_LEN = 200;
const MAX_NONCE_LEN = 128;

export function resolveRequestId(rawHeader: string | undefined): string {
  if (rawHeader && REQUEST_ID_RE.test(rawHeader)) return rawHeader;
  return crypto.randomUUID();
}

/**
 * Reads client IP strictly from CF-Connecting-IP (Cloudflare strips client-spoofed values).
 * Falls back to '127.0.0.1' only in non-production environments (e.g. local wrangler dev).
 */
export function getClientIp(
  c: Context,
  config: ValidatedWorkerConfig,
  logger?: WorkerLogger,
): string {
  const cfIp = c.req.header('cf-connecting-ip');
  if (cfIp && cfIp.trim().length > 0) return cfIp.trim();
  if (config.NODE_ENV !== 'production') return '127.0.0.1';
  logger?.warn({ event: 'MISSING_CF_CONNECTING_IP' }, 'CF-Connecting-IP absent in production');
  return 'unknown';
}

export async function generateFingerprintHash(c: Context): Promise<string> {
  const ua = c.req.header('user-agent') ?? '';
  const lang = c.req.header('accept-language') ?? '';
  return sha256Hex(`${ua}|${lang}`);
}

export async function checkRateLimit(
  limiter: RateLimit,
  key: string,
  c: Context,
): Promise<Response | null> {
  const { success } = await limiter.limit({ key });
  if (!success) {
    return c.json(
      {
        statusCode: 429,
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down.',
        timestamp: new Date().toISOString(),
      },
      429,
    );
  }
  return null;
}

/**
 * Rejects automated tool UAs and requests missing browser headers.
 *
 * IMPORTANT Cloudflare Workers quirk:
 * `request.headers.get('accept-encoding')` is ALWAYS overwritten to `br, gzip`
 * by Cloudflare's edge. Read the original header via `request.cf.clientAcceptEncoding`.
 */
export function checkBotHeaders(c: Context, meta: WorkerRequestMeta): Response | null {
  if (meta.config.NODE_ENV === 'test') return null;

  const ua = c.req.header('user-agent') ?? '';
  if (SUSPICIOUS_UA_PATTERNS.some((p) => p.test(ua))) {
    meta.logger.warn({ ipHash: meta.ipHash, event: 'BOT_REJECTED' }, 'Suspicious UA blocked');
    return c.json({ error: 'Forbidden' }, 403);
  }

  const hasAccept = Boolean(c.req.header('accept'));
  const hasAcceptLanguage = Boolean(c.req.header('accept-language'));
  const rawReq = c.req.raw as Request & { cf?: { clientAcceptEncoding?: string } };
  const hasAcceptEncoding =
    rawReq.cf !== undefined && typeof rawReq.cf.clientAcceptEncoding === 'string'
      ? rawReq.cf.clientAcceptEncoding.length > 0
      : Boolean(c.req.header('accept-encoding'));

  if (!hasAccept || !hasAcceptLanguage || !hasAcceptEncoding) {
    meta.logger.warn(
      { ipHash: meta.ipHash, event: 'BOT_FINGERPRINT_REJECTED' },
      'Missing browser headers',
    );
    return c.json({ error: 'Forbidden' }, 403);
  }

  return null;
}

/**
 * Verifies stateless HMAC session token + browser fingerprint + canonical path signature
 * + atomic ReplayGuard Durable Object check (called LAST so unauthenticated spam
 * cannot consume DO request quota!).
 */
export async function verifyBrowserSession(
  c: Context<{ Bindings: Env }>,
  meta: WorkerRequestMeta,
): Promise<Response | null> {
  if (meta.config.NODE_ENV === 'test') return null;
  if (
    meta.config.NODE_ENV === 'development' &&
    c.req.header('x-request-signature') === 'dev-bypass'
  ) {
    return null;
  }

  // 1. Exact Origin / Referer verification (prevents prefix spoofing like *.vercel.app.evil.com)
  const origin = c.req.header('origin');
  if (origin && !isAllowedOrigin(origin, meta.config)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const referer = c.req.header('referer');
  if (referer) {
    let refererOrigin: string | null = null;
    try {
      refererOrigin = new URL(referer).origin;
    } catch {
      refererOrigin = null;
    }
    if (!refererOrigin || !isAllowedOrigin(refererOrigin, meta.config)) {
      return c.json({ error: 'Forbidden' }, 403);
    }
  }

  // 2. X-Requested-With check
  if (c.req.header('x-requested-with') !== 'XMLHttpRequest') {
    return c.json({ error: 'Unauthorized: Missing X-Requested-With' }, 401);
  }

  // 3. Required session headers + strict length/format caps (protects 10ms CPU cap)
  const sessionId = c.req.header('x-session-id');
  const nonce = c.req.header('x-nonce');
  const timestampStr = c.req.header('x-timestamp');
  const signature = c.req.header('x-request-signature');
  const sessionKey = c.req.header('x-session-key');

  if (!sessionId || !nonce || !timestampStr || !signature) {
    return c.json({ error: 'Unauthorized: Missing session headers' }, 401);
  }
  if (
    sessionId.length > MAX_SESSION_ID_LEN ||
    nonce.length > MAX_NONCE_LEN ||
    !TIMESTAMP_MS_RE.test(timestampStr) ||
    !HEX_64_RE.test(signature) ||
    (sessionKey !== undefined && sessionKey.length > MAX_NONCE_LEN)
  ) {
    return c.json({ error: 'Unauthorized: Invalid header format' }, 401);
  }

  // 4. Timestamp freshness window
  const timestamp = Number(timestampStr);
  if (Math.abs(Date.now() - timestamp) > meta.config.TOKEN_TTL_MS) {
    return c.json({ error: 'Unauthorized: Request expired' }, 401);
  }

  // 5. Verify stateless sessionId = "<uuid>.<expiresAt>.<fpHash>.<proof>"
  const parts = sessionId.split('.');
  if (parts.length !== 4) {
    return c.json({ error: 'Unauthorized: Invalid session' }, 401);
  }
  const [uuid, expiresAtStr, tokenFpHash, proof] = parts as [string, string, string, string];
  if (
    !uuid ||
    !TIMESTAMP_MS_RE.test(expiresAtStr) ||
    !HEX_64_RE.test(tokenFpHash) ||
    !HEX_64_RE.test(proof)
  ) {
    return c.json({ error: 'Unauthorized: Invalid session' }, 401);
  }
  const expiresAt = Number(expiresAtStr);

  const expectedProof = await hmacSha256Hex(
    meta.config.SESSION_SECRET,
    `${uuid}.${expiresAtStr}.${tokenFpHash}`,
  );
  if (!constantTimeEqual(expectedProof, proof)) {
    return c.json({ error: 'Unauthorized: Invalid session' }, 401);
  }

  // 6. Session expiry
  if (Date.now() > expiresAt) {
    return c.json({ error: 'Unauthorized: Session expired' }, 401);
  }

  // 7. Browser fingerprint binding
  const currentFpHash = await generateFingerprintHash(c);
  if (!constantTimeEqual(currentFpHash, tokenFpHash)) {
    meta.logger.warn(
      { ipHash: meta.ipHash, event: 'FINGERPRINT_MISMATCH' },
      'Session fingerprint mismatch',
    );
    return c.json({ error: 'Unauthorized: Fingerprint mismatch' }, 401);
  }

  // 8. Canonical path HMAC verification (MUST use url.pathname + url.search, NOT full c.req.url!)
  const url = new URL(c.req.url);
  const canonicalPath = url.pathname + url.search;
  const sessionSecret = await hmacSha256Hex(meta.config.SESSION_SECRET, sessionId);
  const expectedSig = await hmacSha256Hex(
    sessionSecret,
    `${sessionId}${nonce}${timestampStr}${canonicalPath}`,
  );

  if (!constantTimeEqual(expectedSig, signature)) {
    meta.logger.warn({ ipHash: meta.ipHash, event: 'INVALID_SIGNATURE' }, 'Invalid HMAC signature');
    return c.json({ error: 'Unauthorized: Invalid signature' }, 401);
  }

  // 9. Atomic ReplayGuard DO check (LAST so unauthenticated traffic never burns DO quota!)
  const replayKey = `${sessionId}:${timestampStr}:${signature}`;
  const replayTtlMs = Math.max(meta.config.TOKEN_TTL_MS * 2, 60_000);
  const replayResult = await checkReplayGuard(
    c.env,
    sessionId,
    replayKey,
    replayTtlMs,
    meta.config.REPLAY_FAIL_MODE,
    meta.logger,
  );

  if (replayResult === 'replay') {
    return c.json({ error: 'Replay Detected' }, 409);
  }
  if (replayResult === 'unavailable') {
    return c.json({ error: 'Service Temporarily Unavailable' }, 503);
  }

  return null;
}

export async function buildRequestMeta(
  c: Context,
  config: ValidatedWorkerConfig,
  logger: WorkerLogger,
  requestId: string,
): Promise<WorkerRequestMeta> {
  const ip = getClientIp(c, config, logger);
  const ipHash = await hashIp(ip, config.IP_SALT);
  return { config, logger, ip, ipHash, requestId };
}
