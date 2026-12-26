import type { ConfigContext, ExpoConfig } from 'expo/config';

const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV ?? 'development';

/**
 * SoulMate Mobile — Expo Development Build Configuration (CNG).
 *
 * Android application identifier `com.novagentechnology.soulmate` is provisional
 * pending final co-founder confirmation and is not registered with external services.
 * Never read or embed secrets, Firebase Admin keys, or signing passwords here.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'SoulMate',
  slug: 'soulmate',
  version: '0.1.0',
  scheme: 'soulmate',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  android: {
    package: 'com.novagentechnology.soulmate',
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
          ndkVersion: '27.1.12297006',
        },
      },
    ],
    './plugins/withAndroidCmakeConfig',
  ],
  extra: {
    appEnv: APP_ENV,
  },
});
