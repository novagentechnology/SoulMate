import { validateEndpointUrl } from '../config/envValidation';
import { ApiError, classifyHttpStatus, parseRetryAfterSeconds } from './apiErrors';
import type {
  AuthTokenResponse,
  OtpRequest,
  OtpRequestResponse,
  OtpVerifyRequest,
  RefreshTokenRequest,
  UpdateProfileRequest,
  UserProfile,
  UserSettings,
} from './apiTypes';
import {
  parseAuthTokenResponse,
  parseErrorResponse,
  parseOtpRequestResponse,
  parseUserProfile,
  parseUserSettings,
} from './contractValidators';
import { emitApiLog, type ApiLogSink } from './redactedLogger';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface SoulMateApiClientOptions {
  readonly baseUrl: string | null;
  readonly isProduction: boolean;
  readonly fetchImpl?: FetchLike;
  readonly defaultTimeoutMs?: number;
  readonly getAccessToken?: () => string | null | Promise<string | null>;
  readonly createCorrelationId?: () => string;
  readonly logSink?: ApiLogSink;
  readonly nowMs?: () => number;
}

type HttpMethod = 'GET' | 'POST' | 'PATCH';

const DEFAULT_TIMEOUT_MS = 15_000;
const API_PREFIX = '/api/v1';

function normalizeBaseUrl(baseUrl: string | null, isProduction: boolean): string {
  if (!baseUrl) {
    throw new ApiError({
      kind: 'CONFIGURATION_ERROR',
      message: 'API base URL is not configured.',
      code: 'API_BASE_URL_MISSING',
      retryable: false,
    });
  }
  let validated: string | null;
  try {
    validated = validateEndpointUrl(
      'EXPO_PUBLIC_API_BASE_URL',
      baseUrl,
      isProduction ? ['https:'] : ['http:', 'https:']
    );
  } catch (err) {
    throw new ApiError({
      kind: 'CONFIGURATION_ERROR',
      message: err instanceof Error ? err.message : 'Invalid API base URL.',
      code: 'API_BASE_URL_INVALID',
      retryable: false,
    });
  }
  if (!validated) {
    throw new ApiError({
      kind: 'CONFIGURATION_ERROR',
      message: 'API base URL is not configured.',
      code: 'API_BASE_URL_MISSING',
      retryable: false,
    });
  }
  return validated.replace(/\/+$/, '');
}

/**
 * Typed REST client strictly scoped to versioned `contracts/openapi/soulmate-v1.yaml` endpoints.
 * Enforces variant-aware HTTPS policy, timeouts, caller cancellation, structured errors,
 * contract response validation, and allow-listed secret-free logging.
 */
export class SoulMateApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultTimeoutMs: number;
  private readonly getAccessToken?: () => string | null | Promise<string | null>;
  private readonly createCorrelationId?: () => string;
  private readonly logSink?: ApiLogSink;
  private readonly nowMs: () => number;

  constructor(options: SoulMateApiClientOptions) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl, options.isProduction);
    this.fetchImpl = options.fetchImpl ?? ((url, init) => fetch(url, init));
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.getAccessToken = options.getAccessToken;
    this.createCorrelationId = options.createCorrelationId;
    this.logSink = options.logSink;
    this.nowMs = options.nowMs ?? (() => Date.now());
  }

  async requestOtp(body: OtpRequest, options?: RequestOptions): Promise<OtpRequestResponse> {
    const { data, status, correlationId } = await this.requestJson(
      'POST',
      '/auth/otp/request',
      body,
      false,
      options
    );
    return parseOtpRequestResponse(data, status, correlationId);
  }

  async verifyOtp(body: OtpVerifyRequest, options?: RequestOptions): Promise<AuthTokenResponse> {
    const { data, status, correlationId } = await this.requestJson(
      'POST',
      '/auth/otp/verify',
      body,
      false,
      options
    );
    return parseAuthTokenResponse(data, '/auth/otp/verify', status, correlationId);
  }

  async refreshToken(
    body: RefreshTokenRequest,
    options?: RequestOptions
  ): Promise<AuthTokenResponse> {
    const { data, status, correlationId } = await this.requestJson(
      'POST',
      '/auth/token/refresh',
      body,
      false,
      options
    );
    return parseAuthTokenResponse(data, '/auth/token/refresh', status, correlationId);
  }

  async logout(options?: RequestOptions): Promise<void> {
    await this.execute('POST', '/auth/logout', undefined, true, options, true);
  }

  async getMe(options?: RequestOptions): Promise<UserProfile> {
    const { data, status, correlationId } = await this.requestJson(
      'GET',
      '/users/me',
      undefined,
      true,
      options
    );
    return parseUserProfile(data, '/users/me', status, correlationId);
  }

  async updateMe(body: UpdateProfileRequest, options?: RequestOptions): Promise<UserProfile> {
    const { data, status, correlationId } = await this.requestJson(
      'PATCH',
      '/users/me',
      body,
      true,
      options
    );
    return parseUserProfile(data, '/users/me', status, correlationId);
  }

  async getSettings(options?: RequestOptions): Promise<UserSettings> {
    const { data, status, correlationId } = await this.requestJson(
      'GET',
      '/settings',
      undefined,
      true,
      options
    );
    return parseUserSettings(data, status, correlationId);
  }

  async updateSettings(body: UserSettings, options?: RequestOptions): Promise<UserSettings> {
    const { data, status, correlationId } = await this.requestJson(
      'PATCH',
      '/settings',
      body,
      true,
      options
    );
    return parseUserSettings(data, status, correlationId);
  }

  private async requestJson(
    method: HttpMethod,
    path: string,
    body: unknown,
    requiresAuth: boolean,
    options?: RequestOptions
  ): Promise<{ data: unknown; status: number; correlationId: string | null }> {
    return this.execute(method, path, body, requiresAuth, options, false);
  }

  private async execute(
    method: HttpMethod,
    path: string,
    body: unknown,
    requiresAuth: boolean,
    options: RequestOptions | undefined,
    allowNoContent: boolean
  ): Promise<{ data: unknown; status: number; correlationId: string | null }> {
    const startedAt = this.nowMs();
    const timeoutMs = options?.timeoutMs ?? this.defaultTimeoutMs;
    const controller = new AbortController();
    let timedOut = false;
    let callerAborted = false;

    const onCallerAbort = () => {
      callerAborted = true;
      controller.abort();
    };

    if (options?.signal) {
      if (options.signal.aborted) {
        callerAborted = true;
        controller.abort();
      } else {
        options.signal.addEventListener('abort', onCallerAbort, { once: true });
      }
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const correlationIdOut = this.createCorrelationId?.() ?? null;
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (correlationIdOut) {
      headers['X-Correlation-Id'] = correlationIdOut;
    }

    try {
      if (requiresAuth && this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      if (callerAborted) {
        throw new ApiError({
          kind: 'CANCELLED',
          message: 'Request was cancelled.',
          correlationId: correlationIdOut,
          retryable: false,
        });
      }

      const response = await this.fetchImpl(`${this.baseUrl}${API_PREFIX}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const responseCorrelationId = response.headers?.get?.('x-correlation-id') ?? correlationIdOut;
      const status = response.status;

      if (!response.ok) {
        const errPayload = await tryParseJson(response);
        const parsedError = parseErrorResponse(errPayload);
        const kind = classifyHttpStatus(status);
        const retryAfterSeconds =
          kind === 'RATE_LIMITED'
            ? parseRetryAfterSeconds(response.headers?.get?.('retry-after') ?? null, this.nowMs())
            : null;
        const apiError = new ApiError({
          kind,
          message: parsedError?.message ?? `Request failed with HTTP ${status}.`,
          status,
          code: parsedError?.code ?? `HTTP_${status}`,
          correlationId: parsedError?.correlationId ?? responseCorrelationId,
          retryAfterSeconds,
        });
        emitApiLog(this.logSink, {
          level: kind === 'SERVER_ERROR' ? 'error' : 'warn',
          event: 'api.request.failed',
          method,
          path,
          status,
          durationMs: this.nowMs() - startedAt,
          correlationId: apiError.correlationId,
          errorKind: apiError.kind,
          errorCode: apiError.code,
        });
        throw apiError;
      }

      if (allowNoContent && status === 204) {
        emitApiLog(this.logSink, {
          level: 'debug',
          event: 'api.request.ok',
          method,
          path,
          status,
          durationMs: this.nowMs() - startedAt,
          correlationId: responseCorrelationId,
        });
        return { data: undefined, status, correlationId: responseCorrelationId };
      }

      const parsed = await tryParseJsonStrict(response, path, status, responseCorrelationId);
      emitApiLog(this.logSink, {
        level: 'debug',
        event: 'api.request.ok',
        method,
        path,
        status,
        durationMs: this.nowMs() - startedAt,
        correlationId: responseCorrelationId,
      });
      return { data: parsed, status, correlationId: responseCorrelationId };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      let mapped: ApiError;
      if (timedOut) {
        mapped = new ApiError({
          kind: 'TIMEOUT',
          message: `Request timed out after ${timeoutMs}ms.`,
          correlationId: correlationIdOut,
          retryable: true,
        });
      } else if (callerAborted) {
        mapped = new ApiError({
          kind: 'CANCELLED',
          message: 'Request was cancelled.',
          correlationId: correlationIdOut,
          retryable: false,
        });
      } else {
        mapped = new ApiError({
          kind: 'NETWORK_ERROR',
          message: 'Network request failed.',
          correlationId: correlationIdOut,
          retryable: true,
        });
      }

      emitApiLog(this.logSink, {
        level: mapped.kind === 'CANCELLED' ? 'debug' : 'warn',
        event: 'api.request.aborted_or_network',
        method,
        path,
        durationMs: this.nowMs() - startedAt,
        correlationId: mapped.correlationId,
        errorKind: mapped.kind,
        errorCode: mapped.code,
      });
      throw mapped;
    } finally {
      clearTimeout(timer);
      options?.signal?.removeEventListener('abort', onCallerAbort);
    }
  }
}

async function tryParseJson(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    if (!text.trim()) {
      return null;
    }
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function tryParseJsonStrict(
  response: Response,
  path: string,
  status: number,
  correlationId: string | null
): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new ApiError({
      kind: 'MALFORMED_PAYLOAD',
      message: `Unable to read response body for ${path}.`,
      status,
      code: 'BODY_READ_FAILED',
      correlationId,
      retryable: false,
    });
  }
  if (!text.trim()) {
    throw new ApiError({
      kind: 'MALFORMED_PAYLOAD',
      message: `Empty JSON response for ${path}.`,
      status,
      code: 'EMPTY_JSON_BODY',
      correlationId,
      retryable: false,
    });
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError({
      kind: 'MALFORMED_PAYLOAD',
      message: `Malformed JSON response for ${path}.`,
      status,
      code: 'INVALID_JSON',
      correlationId,
      retryable: false,
    });
  }
}
