import { SoulMateApiClient, type ApiLogEntry } from '../../core/api';
import {
  createFixtureErrorResponse,
  createFixtureFetch,
  createJsonResponse,
  fixtureAuthTokenResponse,
  fixtureOtpRequestResponse,
} from '../../core/api/fixtures/contractFixtures';
import { SecureSessionStore, type KeyValueSecretBackend } from '../../core/storage';
import { AuthSessionService, deriveAccountScope } from './index';

function createInMemoryBackend(overrides: Partial<KeyValueSecretBackend> = {}): {
  backend: KeyValueSecretBackend;
  store: Map<string, string>;
} {
  const store = new Map<string, string>();
  const backend: KeyValueSecretBackend = {
    isAvailable: overrides.isAvailable ?? (async () => true),
    getItem: overrides.getItem ?? (async (k) => store.get(k) ?? null),
    setItem:
      overrides.setItem ??
      (async (k, v) => {
        store.set(k, v);
      }),
    deleteItem:
      overrides.deleteItem ??
      (async (k) => {
        store.delete(k);
      }),
  };
  return { backend, store };
}

describe('AuthSessionService (MOB-011)', () => {
  it('validates account scope derivation safely', () => {
    expect(deriveAccountScope('01941234-5678-7abc-8def-000000000001')).toBe(
      '01941234-5678-7abc-8def-000000000001'
    );
    expect(() => deriveAccountScope('a!')).toThrow(/account scope/i);
  });

  it('persists verified OpenAPI v1 session in Keystore, enforces expiry, and logs zero secrets', async () => {
    let clock = 1_000_000;
    const logs: ApiLogEntry[] = [];
    const secretPhone = '+94771234567';
    const secretOtp = '482910';
    const secretAccess = 'jwt-secret-access-token';
    const secretRefresh = 'refresh-secret-token-0123456789abcdef';

    const { backend, store } = createInMemoryBackend();
    const secureStore = new SecureSessionStore(backend);
    const apiClient = new SoulMateApiClient({
      baseUrl: 'https://api.soulmate.example',
      isProduction: true,
      logSink: (entry) => logs.push(entry),
      fetchImpl: createFixtureFetch({
        'POST /api/v1/auth/otp/request': () => createJsonResponse(fixtureOtpRequestResponse, 202),
        'POST /api/v1/auth/otp/verify': () =>
          createJsonResponse(
            {
              ...fixtureAuthTokenResponse,
              accessToken: secretAccess,
              refreshToken: secretRefresh,
              expiresInSeconds: 900,
            },
            200
          ),
      }),
    });

    const service = new AuthSessionService({
      apiClient,
      secureStore,
      deviceName: 'Pixel Test',
      nowMs: () => clock,
    });

    const otpRes = await service.requestOtp(secretPhone);
    expect(otpRes.retryAfterSeconds).toBe(60);
    expect(service.getActiveSession()).toBeNull();

    const session = await service.verifyOtp(secretPhone, secretOtp);
    expect(session.deviceId).toBe(fixtureAuthTokenResponse.deviceId);
    expect(service.getAccessToken()).toBe(secretAccess);
    expect(store.size).toBe(3);

    // Advance past 900s access TTL -> fails closed
    clock += 900_000;
    expect(service.isSessionExpired()).toBe(true);
    expect(service.getActiveSession()).toBeNull();
    expect(service.getAccessToken()).toBeNull();

    // Restart check sees persisted Keystore slots
    const restore = await service.inspectPersistedSession(session.accountScope);
    expect(restore).toEqual({
      status: 'AUTHENTICATED',
      accountScope: session.accountScope,
      deviceId: fixtureAuthTokenResponse.deviceId,
      hasRefreshToken: true,
    });

    // Clear removes all slots cleanly
    await service.clearSession(session.accountScope);
    expect(store.size).toBe(0);

    // Proof: zero secrets emitted in API logs
    const serialized = JSON.stringify(logs);
    expect(serialized).not.toContain(secretPhone);
    expect(serialized).not.toContain(secretOtp);
    expect(serialized).not.toContain(secretAccess);
    expect(serialized).not.toContain(secretRefresh);
  });

  it('rolls back Keystore secrets on partial write failure', async () => {
    let writes = 0;
    const { backend, store } = createInMemoryBackend({
      setItem: async (k, v) => {
        writes += 1;
        if (writes === 2) {
          throw new Error('Disk full');
        }
        store.set(k, v);
      },
    });

    const service = new AuthSessionService({
      apiClient: new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        fetchImpl: createFixtureFetch({
          'POST /api/v1/auth/otp/verify': () => createJsonResponse(fixtureAuthTokenResponse, 200),
        }),
      }),
      secureStore: new SecureSessionStore(backend),
      deviceName: 'Pixel Test',
    });

    await expect(service.verifyOtp('+94771234567', '123456')).rejects.toThrow();
    expect(service.getActiveSession()).toBeNull();
    expect(store.size).toBe(0);
  });

  it('fails closed on drifted backend responses, 429, timeout, partial slots, and key invalidation', async () => {
    const { backend, store } = createInMemoryBackend();
    const secureStore = new SecureSessionStore(backend);

    // Drifted J1-DRIFT-02 response writes zero Keystore entries
    const driftedService = new AuthSessionService({
      apiClient: new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        fetchImpl: async () =>
          createJsonResponse(
            { accessToken: 'a', refreshToken: 'b', userId: 'u1', deviceId: 'd1' },
            200
          ),
      }),
      secureStore,
      deviceName: 'Pixel Test',
    });
    await expect(driftedService.verifyOtp('+94771234567', '123456')).rejects.toMatchObject({
      kind: 'MALFORMED_PAYLOAD',
    });
    expect(store.size).toBe(0);

    // 429 propagates structured Retry-After error
    const rateLimitedService = new AuthSessionService({
      apiClient: new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        fetchImpl: async () =>
          createJsonResponse(createFixtureErrorResponse('RATE_LIMITED', 'Too many'), 429, {
            'Retry-After': '45',
          }),
      }),
      secureStore,
      deviceName: 'Pixel Test',
    });
    await expect(rateLimitedService.requestOtp('+94771234567')).rejects.toMatchObject({
      kind: 'RATE_LIMITED',
      retryAfterSeconds: 45,
    });

    // Timeout propagates cleanly
    const timeoutService = new AuthSessionService({
      apiClient: new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        defaultTimeoutMs: 20,
        fetchImpl: (_url, init) =>
          new Promise<Response>((_res, rej) => {
            init?.signal?.addEventListener('abort', () => rej(new Error('Aborted')));
          }),
      }),
      secureStore,
      deviceName: 'Pixel Test',
    });
    await expect(timeoutService.requestOtp('+94771234567')).rejects.toMatchObject({
      kind: 'TIMEOUT',
    });

    // Partial persisted slots are wiped on restart
    await secureStore.setSecret('user-1234', 'accessToken', 'orphan-token');
    const partialRestore = await driftedService.inspectPersistedSession('user-1234');
    expect(partialRestore.status).toBe('UNAUTHENTICATED');
    expect(store.size).toBe(0);

    // Key invalidation wipes affected account and fails closed
    const invalidatedBackend = createInMemoryBackend({
      getItem: async () => {
        throw new Error('KeyPermanentlyInvalidatedException');
      },
    });
    const invService = new AuthSessionService({
      apiClient: new SoulMateApiClient({
        baseUrl: 'https://api.soulmate.example',
        isProduction: true,
        fetchImpl: async () => createJsonResponse(fixtureOtpRequestResponse, 202),
      }),
      secureStore: new SecureSessionStore(invalidatedBackend.backend),
      deviceName: 'Pixel Test',
    });
    const invRestore = await invService.inspectPersistedSession('user-1234');
    expect(invRestore.status).toBe('UNAUTHENTICATED');
  });
});
