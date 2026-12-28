import type { Context } from 'hono';
import { encryptPayload } from './crypto.js';
import { generateWatermarkSeed, watermarkContent } from './watermark.js';
import type { WorkerLogger } from './logger.js';

/**
 * Watermarks the payload, logs a privacy-preserving watermark audit event (hashed IP only),
 * and encrypts the envelope with AES-GCM when `X-Session-Key` is provided.
 */
export async function sendSecureResponse(
  c: Context,
  data: unknown,
  logger: WorkerLogger,
  ipHash: string,
  meta?: Record<string, unknown>,
): Promise<Response> {
  const ua = c.req.header('user-agent') ?? '';
  const watermarkSeed = await generateWatermarkSeed(ipHash, ua);
  const watermarked = watermarkContent(data, watermarkSeed);
  const url = new URL(c.req.url);

  logger.info(
    {
      event: 'WATERMARK_SESSION',
      watermarkSeed,
      ipHash,
      path: url.pathname + url.search,
    },
    'Served watermarked response',
  );

  const responseBody: Record<string, unknown> = { data: watermarked };
  if (meta) {
    responseBody.meta = meta;
  }

  const sessionKey = c.req.header('x-session-key');
  if (sessionKey) {
    const encrypted = await encryptPayload(responseBody, sessionKey);
    return c.json(encrypted, 200);
  }

  return c.json(responseBody, 200);
}
