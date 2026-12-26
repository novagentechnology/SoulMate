import type { ConfigContext, ExpoConfig } from 'expo/config';

type AppVariant = 'development' | 'production';

function resolveAppVariant(raw: string | undefined): AppVariant {
  if (raw === undefined || raw.trim() === '') {
    return 'development';
  }
  const normalized = raw.trim();
  if (normalized === 'development' || normalized === 'production') {
    return normalized;
  }
  throw new Error(
    `Invalid APP_VARIANT "${raw}". Allowed values are "development" or "production".`
  );
}

const VARIANT_CONFIG: Record<
  AppVariant,
  {
    readonly name: string;
    readonly slug: string;
    readonly androidPackage: string;
    readonly scheme: string;
  }
> = {
  development: {
    name: 'SoulMate Dev',
    slug: 'soulmate-dev',
    androidPackage: 'com.novagentechnology.soulmate.dev',
    scheme: 'soulmate-dev',
  },
  production: {
    name: 'SoulMate',
    slug: 'soulmate',
    androidPackage: 'com.novagentechnology.soulmate',
    scheme: 'soulmate',
  },
};

/**
 * SoulMate Mobile — Typed Expo Development Build Configuration (CNG).
 *
 * Build-time variant selection uses `APP_VARIANT` (defaults to `development`
 * for local development; production requires explicit `APP_VARIANT=production`;
 * unknown values throw). The validated variant is embedded into `extra.appVariant`
 * as the single authoritative runtime variant source.
 *
 * Never read or embed secrets, Firebase credentials, or signing passwords here.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = resolveAppVariant(process.env.APP_VARIANT);
  const variantSettings = VARIANT_CONFIG[variant];

  return {
    ...config,
    name: variantSettings.name,
    slug: variantSettings.slug,
    version: '0.1.0',
    scheme: variantSettings.scheme,
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    icon: './assets/icon.png',
    android: {
      package: variantSettings.androidPackage,
      adaptiveIcon: {
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundColor: '#0D1020',
      },
      predictiveBackGestureEnabled: false,
    },
    plugins: [
      'expo-dev-client',
      [
        'expo-build-properties',
        {
          android: {
            compileSdkVersion: 37,
            targetSdkVersion: 36,
            minSdkVersion: 24,
            buildToolsVersion: '37.0.0',
            cmakeVersion: '3.30.5',
            usesCleartextTraffic: false,
          },
        },
      ],
      './plugins/withSoulMateAndroidSecurity.js',
      './plugins/withSoulMateCmakeObjectPathMax.js',
      ['expo-secure-store', { configureAndroidBackup: false }],
    ],
    extra: {
      appVariant: variant,
    },
  };
};
