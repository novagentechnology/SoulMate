export type AppVariant = 'development' | 'production';

export interface MobileRuntimeConfig {
  readonly appVariant: AppVariant;
  readonly apiBaseUrl: string | null;
  readonly wsUrl: string | null;
  readonly isProduction: boolean;
}

export interface ValidatedBackendEndpoints {
  readonly apiBaseUrl: string;
  readonly wsUrl: string;
}

function resolveRuntimeVariant(raw: string | undefined): AppVariant {
  if (raw === undefined || raw.trim() === '') {
    return 'development';
  }
  const normalized = raw.trim();
  if (normalized === 'development' || normalized === 'production') {
    return normalized;
  }
  throw new Error(
    `Invalid EXPO_PUBLIC_APP_VARIANT "${raw}". Expected "development" or "production".`
  );
}

function validateEndpointUrl(
  name: string,
  raw: string | undefined,
  allowedProtocols: readonly string[]
): string | null {
  const value = raw?.trim();
  if (!value) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid URL. Received "${value}".`);
  }

  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new Error(
      `${name} must use one of [${allowedProtocols.join(', ')}]. Received "${parsed.protocol}".`
    );
  }

  return value;
}

/**
 * Public, non-secret runtime configuration boundary.
 *
 * EXPO_PUBLIC_* variables are bundled into client code and are NOT confidential.
 * Never place secrets, JWT keys, Firebase Admin keys, S3 keys, or TURN secrets here.
 *
 * Because MOB-001 does not connect to the backend, missing API/WS endpoints are
 * permitted during bootstrap so the welcome screen renders cleanly.
 */
export function loadMobileConfig(
  env: Record<string, string | undefined> = process.env
): MobileRuntimeConfig {
  const appVariant = resolveRuntimeVariant(env.EXPO_PUBLIC_APP_VARIANT);
  const isProduction = appVariant === 'production';

  const apiBaseUrl = validateEndpointUrl(
    'EXPO_PUBLIC_API_BASE_URL',
    env.EXPO_PUBLIC_API_BASE_URL,
    isProduction ? ['https:'] : ['http:', 'https:']
  );

  const wsUrl = validateEndpointUrl(
    'EXPO_PUBLIC_WS_URL',
    env.EXPO_PUBLIC_WS_URL,
    isProduction ? ['wss:'] : ['ws:', 'wss:']
  );

  return Object.freeze({
    appVariant,
    apiBaseUrl,
    wsUrl,
    isProduction,
  });
}

/**
 * Guard for future backend-dependent features (MOB-010+): requires valid endpoints.
 */
export function requireBackendEndpoints(
  config: MobileRuntimeConfig = mobileConfig
): ValidatedBackendEndpoints {
  if (!config.apiBaseUrl || !config.wsUrl) {
    throw new Error(
      'Backend endpoints are not configured. Set EXPO_PUBLIC_API_BASE_URL and EXPO_PUBLIC_WS_URL.'
    );
  }
  return {
    apiBaseUrl: config.apiBaseUrl,
    wsUrl: config.wsUrl,
  };
}

export const mobileConfig: MobileRuntimeConfig = loadMobileConfig();
