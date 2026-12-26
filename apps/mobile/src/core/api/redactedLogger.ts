export type ApiLogLevel = 'debug' | 'warn' | 'error';

export interface ApiLogEntry {
  readonly level: ApiLogLevel;
  readonly event: string;
  readonly method: string;
  readonly path: string;
  readonly status?: number | null;
  readonly durationMs?: number;
  readonly correlationId?: string | null;
  readonly errorKind?: string | null;
  readonly errorCode?: string | null;
}

export type ApiLogSink = (entry: ApiLogEntry) => void;

const SENSITIVE_KEY_PATTERN =
  /authorization|cookie|token|secret|password|otp|phone|email|bearer|key|signature|credential/i;

const BEARER_VALUE_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

/**
 * Redacts sensitive keys and Bearer tokens from log metadata before emission.
 * Never logs raw request/response bodies or headers.
 */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return '[TRUNCATED]';
  }
  if (typeof value === 'string') {
    return value.replace(BEARER_VALUE_PATTERN, 'Bearer [REDACTED]');
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value !== null && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      output[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : redactValue(v, depth + 1);
    }
    return output;
  }
  return value;
}

/**
 * Emits a strictly allow-listed, redacted log entry.
 * Uses only the explicit allow-list fields of `ApiLogEntry` so tokens/bodies cannot leak.
 */
export function emitApiLog(sink: ApiLogSink | undefined, entry: ApiLogEntry): void {
  if (!sink) {
    return;
  }
  const safeEntry: ApiLogEntry = {
    level: entry.level,
    event: String(redactValue(entry.event)),
    method: entry.method,
    path: String(redactValue(entry.path)).split('?')[0] ?? entry.path,
    ...(entry.status !== undefined ? { status: entry.status } : {}),
    ...(entry.durationMs !== undefined ? { durationMs: entry.durationMs } : {}),
    ...(entry.correlationId !== undefined
      ? {
          correlationId:
            entry.correlationId === null ? null : String(redactValue(entry.correlationId)),
        }
      : {}),
    ...(entry.errorKind !== undefined ? { errorKind: entry.errorKind } : {}),
    ...(entry.errorCode !== undefined
      ? { errorCode: entry.errorCode === null ? null : String(redactValue(entry.errorCode)) }
      : {}),
  };
  sink(safeEntry);
}
