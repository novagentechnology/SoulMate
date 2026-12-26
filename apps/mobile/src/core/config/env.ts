import Constants from 'expo-constants';

import {
  loadMobileConfig,
  requireBackendEndpoints as requireEndpoints,
  type AppVariant,
  type MobileRuntimeConfig,
  type ValidatedBackendEndpoints,
} from './envValidation';

export type { AppVariant, MobileRuntimeConfig, ValidatedBackendEndpoints };
export { loadMobileConfig };

export interface ExpoConstantsLike {
  readonly expoConfig?: {
    readonly extra?: Record<string, unknown> | null;
  } | null;
}

/**
 * Extracts the authoritative variant from Expo Constants and loads runtime config.
 * Separated as a pure wiring helper so runtime tests exercise the exact `Constants.expoConfig?.extra?.appVariant` path.
 */
export function loadMobileConfigFromConstants(
  constantsObj: ExpoConstantsLike,
  env: Record<string, string | undefined> = process.env
): MobileRuntimeConfig {
  const authoritativeAppVariant: unknown = constantsObj.expoConfig?.extra?.appVariant;
  return loadMobileConfig(authoritativeAppVariant, env);
}

/**
 * Authoritative runtime mobile configuration.
 * Variant derives exclusively from `Constants.expoConfig?.extra?.appVariant` (set at build time
 * from `APP_VARIANT` in `app.config.ts`). No runtime `EXPO_PUBLIC_*` variable can override it.
 */
export const mobileConfig: MobileRuntimeConfig = loadMobileConfigFromConstants(
  Constants,
  process.env
);

export function requireBackendEndpoints(
  config: MobileRuntimeConfig = mobileConfig
): ValidatedBackendEndpoints {
  return requireEndpoints(config);
}
