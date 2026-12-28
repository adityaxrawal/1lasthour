export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

const LEVEL_RANK: Record<LogLevel, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};

export interface WorkerLogger {
  debug: (meta: Record<string, unknown>, message: string) => void;
  info: (meta: Record<string, unknown>, message: string) => void;
  warn: (meta: Record<string, unknown>, message: string) => void;
  error: (meta: Record<string, unknown>, message: string) => void;
}

/**
 * Compact structured JSON logger for Cloudflare Workers Logs & Traces.
 * Avoids pino/pino-pretty overhead and keeps ingestion well under 0.5 GB/day.
 */
export function createLogger(minLevel: LogLevel = 'info', requestId?: string): WorkerLogger {
  const minRank = LEVEL_RANK[minLevel];

  const emit = (level: LogLevel, meta: Record<string, unknown>, message: string) => {
    if (LEVEL_RANK[level] < minRank) return;
    const payload = JSON.stringify({
      ...meta,
      level,
      ...(requestId ? { requestId } : {}),
      message,
      timestamp: new Date().toISOString(),
    });
    if (level === 'error' || level === 'fatal') {
      console.error(payload);
    } else if (level === 'warn') {
      console.warn(payload);
    } else {
      console.log(payload);
    }
  };

  return {
    debug: (meta, message) => emit('debug', meta, message),
    info: (meta, message) => emit('info', meta, message),
    warn: (meta, message) => emit('warn', meta, message),
    error: (meta, message) => emit('error', meta, message),
  };
}
