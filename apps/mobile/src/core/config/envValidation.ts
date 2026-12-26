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

/**
 * Fail-closed validation for the authoritative build-embedded app variant
 * (`Constants.expoConfig?.extra?.appVariant`).
 *
 * Never defaults to "development" when missing or invalid.
 */
export function parseAuthoritativeVariant(raw: unknown): AppVariant {
  if (typeof raw !== 'string') {
    throw new Error(
      'Missing or non-string authoritative appVariant in Expo config extra.appVariant.'
    );
  }
  const normalized = raw.trim();
  if (normalized === 'development' || normalized === 'production') {
    return normalized;
  }
  throw new Error(
    `Invalid authoritative appVariant "${normalized}". Expected "development" or "production".`
  );
}

/**
 * Validates public endpoint URLs without ever logging credentials or sensitive URL parts.
 * Rejects malformed URLs, embedded credentials, URL fragments, ambiguous query strings,
 * and protocols disallowed for the active authoritative variant.
 */
export function validateEndpointUrl(
  name: string,
  raw: string | undefined,
  allowedProtocols: readonly string[]
): string | null {
  if (raw === undefined) {
    return null;
  }
  const value = raw.trim();
  if (value === '') {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid URL.`);
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error(`${name} must not contain embedded URL credentials.`);
  }

  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new Error(
      `${name} must use one of [${allowedProtocols.join(', ')}]. Received protocol "${parsed.protocol}".`
    );
  }

  if (parsed.hash !== '') {
    throw new Error(`${name} must not contain URL fragments.`);
  }

  if (parsed.search !== '') {
    throw new Error(`${name} must not contain query parameters.`);
  }

  return value;
}

/**
 * Pure runtime configuration loader.
 *
 * Security policy derives strictly from `authoritativeVariant` (embedded at build time
 * from `APP_VARIANT` into `extra.appVariant`). Obsolete runtime variables such as
 * `EXPO_PUBLIC_APP_VARIANT` are intentionally ignored and cannot weaken production policy.
 *
 * Note: JavaScript configuration validation is application-level defense-in-depth and does
 * not replace Android native network security configuration (scoped to MOB-002).
 */
export function loadMobileConfig(
  authoritativeVariant: unknown,
  env: Record<string, string | undefined> = process.env
): MobileRuntimeConfig {
  const appVariant = parseAuthoritativeVariant(authoritativeVariant);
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
 * Guard for future backend-dependent features (MOB-010+): requires both endpoints.
 */
export function requireBackendEndpoints(
  config: MobileRuntimeConfig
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
