export type ApiErrorKind =
  | 'CONFIGURATION_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'MALFORMED_PAYLOAD';

export interface ApiErrorOptions {
  readonly kind: ApiErrorKind;
  readonly message: string;
  readonly status?: number | null;
  readonly code?: string | null;
  readonly correlationId?: string | null;
  readonly retryAfterSeconds?: number | null;
  readonly retryable?: boolean;
}

/**
 * Structured, non-sensitive API error.
 * Intentionally excludes raw request/response bodies, credentials, tokens, and headers.
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly code: string | null;
  readonly correlationId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly retryable: boolean;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.status = options.status ?? null;
    this.code = options.code ?? null;
    this.correlationId = options.correlationId ?? null;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.retryable =
      options.retryable ??
      (options.kind === 'NETWORK_ERROR' ||
        options.kind === 'TIMEOUT' ||
        options.kind === 'RATE_LIMITED' ||
        options.kind === 'SERVER_ERROR');
  }
}

export function classifyHttpStatus(status: number): ApiErrorKind {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 400 && status < 500) return 'VALIDATION_ERROR';
  return 'SERVER_ERROR';
}

export function parseRetryAfterSeconds(
  headerValue: string | null,
  nowMs = Date.now()
): number | null {
  if (!headerValue) {
    return null;
  }
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
  }
  return null;
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
