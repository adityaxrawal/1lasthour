import { DurableObject } from 'cloudflare:workers';
import { sha256Hex } from './crypto.js';
import type { WorkerLogger } from './logger.js';

const SHARD_COUNT = 4;
const PRUNE_INTERVAL_MS = 60_000;
const HASHED_KEY_RE = /^[0-9a-f]{64}$/;

/**
 * SQLite-backed Durable Object for atomic, globally consistent replay protection.
 * Replaces Redis `SET replay:<key> 1 EX 60 NX`.
 *
 * Stores SHA-256 hashed keys (fixed 64 bytes) rather than raw session/signature strings.
 * Uses opportunistic pruning inside fetch() instead of DO alarms so zero background
 * quota is consumed on the Workers Free plan.
 */
export class ReplayGuard extends DurableObject<Env> {
  private lastPrune = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS seen_replays (
          key TEXT PRIMARY KEY,
          expires_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_seen_replays_exp ON seen_replays(expires_at);
      `);
    });
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const body = (await request.json()) as { key?: unknown; ttlMs?: unknown };
    if (typeof body.key !== 'string' || !HASHED_KEY_RE.test(body.key)) {
      return Response.json({ error: 'Invalid replay key' }, { status: 400 });
    }

    const ttlMs =
      typeof body.ttlMs === 'number' && Number.isFinite(body.ttlMs) && body.ttlMs >= 1000
        ? Math.min(body.ttlMs, 300_000)
        : 60_000;

    // Single synchronous turn (no await between prune/insert) -> zero TOCTOU race!
    const now = Date.now();
    if (now - this.lastPrune > PRUNE_INTERVAL_MS) {
      this.ctx.storage.sql.exec('DELETE FROM seen_replays WHERE expires_at <= ?', now);
      this.lastPrune = now;
    }

    const cursor = this.ctx.storage.sql.exec(
      'INSERT OR IGNORE INTO seen_replays (key, expires_at) VALUES (?, ?)',
      body.key,
      now + ttlMs,
    );

    const accepted = cursor.rowsWritten > 0;
    return Response.json({ accepted }, { status: accepted ? 200 : 409 });
  }
}

export type ReplayCheckResult = 'ok' | 'replay' | 'unavailable';

/**
 * Deterministic shard lookup so identical replays for the same sessionId
 * ALWAYS route to the exact same Durable Object instance.
 */
export async function checkReplayGuard(
  env: Env,
  sessionId: string,
  replayKey: string,
  ttlMs: number,
  failMode: 'open' | 'closed',
  logger: WorkerLogger,
): Promise<ReplayCheckResult> {
  try {
    const [shardHash, hashedKey] = await Promise.all([sha256Hex(sessionId), sha256Hex(replayKey)]);
    const shard = parseInt(shardHash.slice(0, 2), 16) % SHARD_COUNT;
    const id = env.REPLAY_GUARD.idFromName(`shard-${shard}`);
    const stub = env.REPLAY_GUARD.get(id);

    const res = await stub.fetch('https://replay-guard.internal/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: hashedKey, ttlMs }),
    });

    if (res.status === 409) return 'replay';
    if (!res.ok) {
      logger.error(
        { event: 'REPLAY_GUARD_UNAVAILABLE', status: res.status, failMode },
        'ReplayGuard returned non-OK status',
      );
      return failMode === 'open' ? 'ok' : 'unavailable';
    }
    return 'ok';
  } catch (err) {
    logger.error(
      {
        event: 'REPLAY_GUARD_UNAVAILABLE',
        failMode,
        error: err instanceof Error ? err.message : String(err),
      },
      'ReplayGuard call failed',
    );
    return failMode === 'open' ? 'ok' : 'unavailable';
  }
}
