import {
  ApiError,
  SoulMateApiClient,
  isValidE164Phone,
  isValidSixDigitOtp,
  parseRetryAfterSeconds,
  redactValue,
  type ApiLogEntry,
} from './index';
import {
  createFixtureErrorResponse,
  createFixtureFetch,
  createJsonResponse,
  fixtureAuthTokenResponse,
  fixtureOtpRequestResponse,
  fixtureUserProfile,
  fixtureUserSettings,
} from './fixtures/contractFixtures';

describe('SoulMateApiClient (MOB-008)', () => {
  it('enforces HTTPS in production and rejects invalid or credential-bearing URLs', () => {
    expect(
      () =>
        new SoulMateApiClient({
          baseUrl: 'http://api.example.com',
          isProduction: true,
        })
    ).toThrow(ApiError);

    expect(
      () =>
        new SoulMateApiClient({
          baseUrl: 'https://user:pass@api.example.com',
          isProduction: true,
        })
    ).toThrow(ApiError);

    expect(
      () =>
        new SoulMateApiClient({
          baseUrl: null,
          isProduction: false,
        })
    ).toThrow(ApiError);

    // Development permits http://
    expect(
      () =>
        new SoulMateApiClient({
          baseUrl: 'http://10.0.2.2:8080',
          isProduction: false,
        })
    ).not.toThrow();
  });

  it('validates all 8 merged OpenAPI v1 endpoints with contract fixtures and logs zero secrets', async () => {
    const logs: ApiLogEntry[] = [];
    const secretAccessToken = 'super-secret-jwt-access-token-xyz';
    const secretRefreshToken = 'super-secret-refresh-token-0123456789abcdef';
    const secretOtp = '482910';
    const secretPhone = '+94771234567';
    let lastAuthHeader: string | null = null;

    const fetchImpl = createFixtureFetch({
      'POST /api/v1/auth/otp/request': () => createJsonResponse(fixtureOtpRequestResponse, 202),
      'POST /api/v1/auth/otp/verify': () =>
        createJsonResponse(
          {
            ...fixtureAuthTokenResponse,
            accessToken: secretAccessToken,
            refreshToken: secretRefreshToken,
          },
          200
        ),
      'POST /api/v1/auth/token/refresh': () =>
        createJsonResponse(
          {
            ...fixtureAuthTokenResponse,
            accessToken: secretAccessToken,
            refreshToken: secretRefreshToken,
          },
          200
        ),
      'POST /api/v1/auth/logout': (_url, init) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        lastAuthHeader = headers.Authorization ?? null;
        return createJsonResponse(undefined, 204);
      },
      'GET /api/v1/users/me': () => createJsonResponse(fixtureUserProfile, 200),
      'PATCH /api/v1/users/me': () =>
        createJsonResponse({ ...fixtureUserProfile, displayName: 'Updated Name' }, 200),
      'GET /api/v1/settings': () => createJsonResponse(fixtureUserSettings, 200),
      'PATCH /api/v1/settings': () =>
        createJsonResponse({ ...fixtureUserSettings, readReceiptsEnabled: false }, 200),
    });

    const client = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl,
      getAccessToken: () => secretAccessToken,
      createCorrelationId: () => 'corr-client-01',
      logSink: (entry) => logs.push(entry),
    });

    const otpRes = await client.requestOtp({ phoneE164: secretPhone });
    expect(otpRes).toEqual(fixtureOtpRequestResponse);

    const authRes = await client.verifyOtp({
      phoneE164: secretPhone,
      otp: secretOtp,
      deviceName: 'Pixel Test',
      platform: 'ANDROID',
    });
    expect(authRes.expiresInSeconds).toBe(900);
    expect(authRes.user.id).toBe(fixtureUserProfile.id);

    const refreshRes = await client.refreshToken({
      refreshToken: secretRefreshToken,
      deviceId: fixtureAuthTokenResponse.deviceId,
    });
    expect(refreshRes.deviceId).toBe(fixtureAuthTokenResponse.deviceId);

    await client.logout();
    expect(lastAuthHeader).toBe(`Bearer ${secretAccessToken}`);

    const me = await client.getMe();
    expect(me.displayName).toBe(fixtureUserProfile.displayName);

    const updatedMe = await client.updateMe({ displayName: 'Updated Name' });
    expect(updatedMe.displayName).toBe('Updated Name');

    const settings = await client.getSettings();
    expect(settings.themePreference).toBe('SYSTEM');

    const updatedSettings = await client.updateSettings({ readReceiptsEnabled: false });
    expect(updatedSettings.readReceiptsEnabled).toBe(false);

    // Proof: zero tokens, OTPs, phone numbers, or Bearer headers appear in emitted logs
    const serializedLogs = JSON.stringify(logs);
    expect(serializedLogs).not.toContain(secretAccessToken);
    expect(serializedLogs).not.toContain(secretRefreshToken);
    expect(serializedLogs).not.toContain(secretOtp);
    expect(serializedLogs).not.toContain(secretPhone);
    expect(serializedLogs).not.toContain('Bearer ');
    expect(logs).toHaveLength(8);
  });

  it('maps HTTP 401, 403, 404, 409, 429 (Retry-After), and 5xx into structured ApiError', async () => {
    const cases = [
      { status: 401, expectedKind: 'UNAUTHORIZED', code: 'TOKEN_INVALID', retryable: false },
      { status: 403, expectedKind: 'FORBIDDEN', code: 'ACCESS_DENIED', retryable: false },
      { status: 404, expectedKind: 'NOT_FOUND', code: 'RESOURCE_NOT_FOUND', retryable: false },
      { status: 409, expectedKind: 'CONFLICT', code: 'CONFLICT', retryable: false },
      { status: 429, expectedKind: 'RATE_LIMITED', code: 'RATE_LIMITED', retryable: true },
      { status: 503, expectedKind: 'SERVER_ERROR', code: 'SERVICE_UNAVAILABLE', retryable: true },
    ] as const;

    for (const c of cases) {
      const logs: ApiLogEntry[] = [];
      const client = new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        logSink: (e) => logs.push(e),
        fetchImpl: async () =>
          createJsonResponse(
            createFixtureErrorResponse(c.code, `Simulated ${c.status}`, `corr-${c.status}`),
            c.status,
            c.status === 429 ? { 'Retry-After': '45' } : {}
          ),
      });

      await expect(client.getMe()).rejects.toMatchObject({
        name: 'ApiError',
        kind: c.expectedKind,
        status: c.status,
        code: c.code,
        correlationId: `corr-${c.status}`,
        retryable: c.retryable,
        retryAfterSeconds: c.status === 429 ? 45 : null,
      });
      expect(logs[0]?.errorKind).toBe(c.expectedKind);
    }
  });

  it('handles non-JSON error responses safely without crashing', async () => {
    const client = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl: async () => createJsonResponse('<html>502 Bad Gateway</html>', 502),
    });

    await expect(client.getMe()).rejects.toMatchObject({
      kind: 'SERVER_ERROR',
      status: 502,
      code: 'HTTP_502',
      retryable: true,
    });
  });

  it('fails closed with MALFORMED_PAYLOAD on invalid JSON, J1 empty 202, or missing expiresInSeconds', async () => {
    const invalidJsonClient = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl: async () => createJsonResponse('{not-json', 200),
    });
    await expect(invalidJsonClient.getMe()).rejects.toMatchObject({
      kind: 'MALFORMED_PAYLOAD',
      code: 'INVALID_JSON',
    });

    // J1-DRIFT-01 guard: empty 202 body must NOT silently pass
    const empty202Client = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl: async () => createJsonResponse(undefined, 202),
    });
    await expect(empty202Client.requestOtp({ phoneE164: '+94771234567' })).rejects.toMatchObject({
      kind: 'MALFORMED_PAYLOAD',
      code: 'EMPTY_JSON_BODY',
    });

    // J1-DRIFT-02 guard: missing expiresInSeconds/user must fail closed
    const driftAuthClient = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl: async () =>
        createJsonResponse(
          { accessToken: 'tok', refreshToken: 'ref', userId: 'u1', deviceId: 'd1' },
          200
        ),
    });
    await expect(
      driftAuthClient.refreshToken({
        refreshToken: 'a'.repeat(32),
        deviceId: '01941234-5678-7abc-8def-000000000099',
      })
    ).rejects.toMatchObject({
      kind: 'MALFORMED_PAYLOAD',
      code: 'CONTRACT_VALIDATION_FAILED',
    });
  });

  it('enforces request timeout and caller AbortSignal cancellation', async () => {
    const hangingFetch = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('Aborted'));
        });
      });

    const client = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      fetchImpl: hangingFetch,
    });

    await expect(client.getMe({ timeoutMs: 25 })).rejects.toMatchObject({
      kind: 'TIMEOUT',
      retryable: true,
    });

    const controller = new AbortController();
    const pending = client.getMe({ signal: controller.signal, timeoutMs: 5000 });
    controller.abort();
    await expect(pending).rejects.toMatchObject({
      kind: 'CANCELLED',
      retryable: false,
    });
  });

  it('redacts sensitive fields and validates E.164/OTP/Retry-After helpers', () => {
    const redacted = redactValue({
      authorization: 'Bearer abc.def.ghi',
      nested: { otp: '123456', note: 'using Bearer token123' },
      ok: 'visible',
    }) as Record<string, unknown>;

    expect(redacted.authorization).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).otp).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).note).toBe('using Bearer [REDACTED]');
    expect(redacted.ok).toBe('visible');

    expect(isValidE164Phone('+94771234567')).toBe(true);
    expect(isValidE164Phone('0771234567')).toBe(false);
    expect(isValidSixDigitOtp('482910')).toBe(true);
    expect(isValidSixDigitOtp('48291a')).toBe(false);

    expect(parseRetryAfterSeconds('30')).toBe(30);
    expect(parseRetryAfterSeconds('invalid')).toBeNull();
  });
});
