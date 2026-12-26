import { loadMobileConfig, requireBackendEndpoints } from './envValidation';

describe('loadMobileConfig', () => {
  it('accepts valid production HTTPS and WSS endpoints', () => {
    const config = loadMobileConfig('production', {
      EXPO_PUBLIC_API_BASE_URL: 'https://api.soulmate.example',
      EXPO_PUBLIC_WS_URL: 'wss://ws.soulmate.example/ws',
    });

    expect(config).toEqual({
      appVariant: 'production',
      isProduction: true,
      apiBaseUrl: 'https://api.soulmate.example',
      wsUrl: 'wss://ws.soulmate.example/ws',
    });
  });

  it('fails closed when authoritative appVariant is missing or invalid', () => {
    expect(() => loadMobileConfig(undefined, {})).toThrow(/authoritative/i);
    expect(() => loadMobileConfig('staging', {})).toThrow(/authoritative/i);
  });

  it('rejects cleartext HTTP/WS endpoints in production even if dev override env is present', () => {
    expect(() =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_APP_VARIANT: 'development',
        EXPO_PUBLIC_API_BASE_URL: 'http://api.soulmate.example',
      })
    ).toThrow(/https/i);

    expect(() =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_WS_URL: 'ws://ws.soulmate.example/ws',
      })
    ).toThrow(/wss/i);
  });

  it('rejects embedded credentials without leaking them in errors', () => {
    expect(() =>
      loadMobileConfig('development', {
        EXPO_PUBLIC_API_BASE_URL: 'https://user:s3cr3t@api.soulmate.example',
      })
    ).toThrow(/credentials/i);
  });

  it('enforces required endpoints via requireBackendEndpoints', () => {
    const emptyConfig = loadMobileConfig('development', {});
    expect(() => requireBackendEndpoints(emptyConfig)).toThrow(/EXPO_PUBLIC_API_BASE_URL/);
  });
});
