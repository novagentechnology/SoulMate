export type AppEnvironment = 'development' | 'staging' | 'production';

export interface MobileRuntimeConfig {
  readonly appEnv: AppEnvironment;
  readonly apiBaseUrl: string;
  readonly wsUrl: string;
  readonly isProduction: boolean;
}

function parseAppEnv(raw: string | undefined): AppEnvironment {
  if (raw === 'production' || raw === 'staging' || raw === 'development') {
    return raw;
  }
  return 'development';
}

/**
 * Public, non-secret runtime configuration boundary.
 * Only EXPO_PUBLIC_* values are readable in the mobile bundle; secrets must never be placed here.
 */
export const mobileConfig: MobileRuntimeConfig = (() => {
  const appEnv = parseAppEnv(process.env.EXPO_PUBLIC_APP_ENV);
  const apiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || 'http://10.0.2.2:8080/api/v1';
  const wsUrl =
    process.env.EXPO_PUBLIC_WS_URL?.trim() || 'ws://10.0.2.2:8080/ws';

  return Object.freeze({
    appEnv,
    apiBaseUrl,
    wsUrl,
    isProduction: appEnv === 'production',
  });
})();
