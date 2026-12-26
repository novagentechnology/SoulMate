import React from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { mobileConfig } from '../core/config/env';

/**
 * Candidate WCAG 2.1 AA-verified palette (pending founder brand sign-off).
 * Full design-system token library is scoped to MOB-005.
 */
const PALETTE = {
  light: {
    canvas: '#F8FAFC',
    elevated: '#FFFFFF',
    primaryFill: '#6D28D9',
    onPrimary: '#FFFFFF',
    accentText: '#6D28D9',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    border: '#CBD5E1',
  },
  dark: {
    canvas: '#0D1020',
    elevated: '#161B30',
    primaryFill: '#6D28D9',
    onPrimary: '#FFFFFF',
    accentText: '#A78BFA',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    border: '#334155',
  },
} as const;

export default function App(): React.JSX.Element {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const colors = isDark ? PALETTE.dark : PALETTE.light;

  const androidTopInset =
    Platform.OS === 'android' ? (NativeStatusBar.currentHeight ?? 0) : 0;

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.canvas, paddingTop: androidTopInset },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="SoulMate emblem"
            style={[styles.badge, { backgroundColor: colors.primaryFill }]}
          >
            <Text style={[styles.badgeLetter, { color: colors.onPrimary }]}>
              SM
            </Text>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.textPrimary }]}
          >
            SoulMate
          </Text>

          <Text style={[styles.tagline, { color: colors.accentText }]}>
            Beyond Messages.
          </Text>

          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Privacy-first real-time communication by NovaGen Technology.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.elevated,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.cardLabel, { color: colors.textMuted }]}>
            MOBILE FOUNDATION BOOTSTRAP
          </Text>
          <Text style={[styles.cardValue, { color: colors.textPrimary }]}>
            Environment: {mobileConfig.appEnv}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 28,
  },
  hero: {
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  badgeLetter: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
  },
  tagline: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 6,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  cardValue: {
    fontSize: 15,
    fontWeight: '500',
  },
});
