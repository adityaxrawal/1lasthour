import { sha256Hex } from './crypto.js';

const ZERO_WIDTH_CHARS = ['\u200B', '\u200C'] as const;

const bitCache = new Map<string, Uint8Array>();

function sessionIdToBits(sessionId: string): Uint8Array {
  const key = sessionId.slice(0, 8);
  let bits = bitCache.get(key);
  if (!bits) {
    bits = new Uint8Array(key.length * 8);
    let idx = 0;
    for (let i = 0; i < key.length; i++) {
      const code = key.charCodeAt(i);
      for (let b = 7; b >= 0; b--) {
        bits[idx++] = (code >> b) & 1;
      }
    }
    if (bitCache.size > 500) bitCache.clear();
    bitCache.set(key, bits);
  }
  return bits;
}

export function watermarkText(text: string, sessionId: string): string {
  if (!text.includes(' ')) return text;
  const bits = sessionIdToBits(sessionId);
  const words = text.split(' ');
  const limit = Math.min(words.length, bits.length);
  for (let i = 0; i < limit; i++) {
    words[i] = words[i] + ZERO_WIDTH_CHARS[bits[i]! & 1]!;
  }
  return words.join(' ');
}

/**
 * Non-prose keys that MUST NOT be watermarked:
 * - identity/routing keys (keeps URL segments clean)
 * - LaTeX / formula / CSS / icon / badge keys (prevents invisible chars in KaTeX & UI styling)
 */
const SKIP_WATERMARK_KEYS = new Set([
  'id',
  'topicId',
  'moduleId',
  'losId',
  'losCode',
  'slug',
  'level',
  'sortOrder',
  'studyHours',
  'studyTime',
  'shortTitle',
  'weight',
  'number',
  'isPublished',
  'createdAt',
  'updatedAt',
  'latex',
  'formulaText',
  'icon',
  'iconName',
  'color',
  'conceptType',
  'type',
  'kind',
  'version',
]);

export function watermarkContent<T>(content: T, sessionId: string): T {
  if (typeof content === 'string') {
    return watermarkText(content, sessionId) as unknown as T;
  }
  if (Array.isArray(content)) {
    const out = new Array(content.length);
    for (let i = 0; i < content.length; i++) {
      out[i] = watermarkContent(content[i], sessionId);
    }
    return out as unknown as T;
  }
  if (content !== null && typeof content === 'object') {
    const src = content as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(src)) {
      out[k] = SKIP_WATERMARK_KEYS.has(k) ? src[k] : watermarkContent(src[k], sessionId);
    }
    return out as unknown as T;
  }
  return content;
}

export async function generateWatermarkSeed(ipHash: string, ua: string): Promise<string> {
  return (await sha256Hex(`${ipHash}:${ua}:${Date.now()}`)).slice(0, 16);
}
