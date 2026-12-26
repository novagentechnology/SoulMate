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

const authoritativeAppVariant: unknown = Constants.expoConfig?.extra?.appVariant;

/**
 * Authoritative runtime mobile configuration.
 * Variant derives exclusively from `Constants.expoConfig?.extra?.appVariant` (set at build time
 * from `APP_VARIANT` in `app.config.ts`). No runtime `EXPO_PUBLIC_*` variable can override it.
 */
export const mobileConfig: MobileRuntimeConfig = loadMobileConfig(
  authoritativeAppVariant,
  process.env
);

export function requireBackendEndpoints(
  config: MobileRuntimeConfig = mobileConfig
): ValidatedBackendEndpoints {
  return requireEndpoints(config);
}
