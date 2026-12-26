import React from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { mobileConfig } from '../core/config/env';
import { ThemeProvider, useTheme } from '../design-system';

function WelcomeScreen(): React.JSX.Element {
  const { colors, isDark, layout, typography } = useTheme();

  const androidTopInset = Platform.OS === 'android' ? (NativeStatusBar.currentHeight ?? 0) : 0;

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.surface.canvas, paddingTop: androidTopInset },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: layout.spacing.xxl, paddingVertical: layout.spacing.xxxl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.hero, { gap: layout.spacing.md }]}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="SoulMate emblem"
            style={[
              styles.badge,
              {
                backgroundColor: colors.brand.primaryFill,
                borderRadius: layout.radii.bubble,
                marginBottom: layout.spacing.sm,
              },
            ]}
          >
            <Text style={[styles.badgeLetter, { color: colors.text.onPrimaryFill }]}>SM</Text>
          </View>

          <Text
            accessibilityRole="header"
            style={[typography.display, styles.centeredText, { color: colors.text.primary }]}
          >
            SoulMate
          </Text>

          <Text style={[typography.h2, styles.centeredText, { color: colors.brand.primaryText }]}>
            Beyond Messages.
          </Text>

          <Text
            style={[
              typography.body,
              styles.centeredText,
              styles.subtitleMaxWidth,
              { color: colors.text.muted },
            ]}
          >
            Privacy-first real-time communication by NovaGen Technology.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface.elevated,
              borderColor: colors.border.subtle,
              borderRadius: layout.radii.card,
              paddingHorizontal: layout.spacing.xl,
              paddingVertical: layout.spacing.lg,
              gap: layout.spacing.xs,
            },
          ]}
        >
          <Text style={[typography.label, { color: colors.text.muted }]}>
            MOBILE FOUNDATION BOOTSTRAP
          </Text>
          <Text style={[typography.bodyStrong, { color: colors.text.primary }]}>
            Variant: {mobileConfig.appVariant}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <WelcomeScreen />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 28,
  },
  hero: {
    alignItems: 'center',
  },
  badge: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLetter: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 1,
  },
  centeredText: {
    textAlign: 'center',
  },
  subtitleMaxWidth: {
    maxWidth: 320,
  },
  card: {
    borderWidth: 1,
  },
});
