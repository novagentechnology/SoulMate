import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { mobileConfig } from '../core/config/env';
import { t } from '../core/i18n';
import { useTheme } from '../design-system';
import { AppContainer } from './AppContainer';

function WelcomeScreen(): React.JSX.Element {
  const { colors, isDark, layout, typography } = useTheme();

  return (
    <SafeAreaView
      edges={['top', 'right', 'bottom', 'left']}
      style={[styles.safeArea, { backgroundColor: colors.surface.canvas }]}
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
            accessibilityLabel={t('brand.emblemLabel')}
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
            {t('brand.name')}
          </Text>

          <Text style={[typography.h2, styles.centeredText, { color: colors.brand.primaryText }]}>
            {t('brand.tagline')}
          </Text>

          <Text
            style={[
              typography.body,
              styles.centeredText,
              styles.subtitleMaxWidth,
              { color: colors.text.muted },
            ]}
          >
            {t('brand.subtitle')}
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
            {t('bootstrap.sectionLabel')}
          </Text>
          <Text style={[typography.bodyStrong, { color: colors.text.primary }]}>
            {t('bootstrap.variant', { variant: mobileConfig.appVariant })}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App(): React.JSX.Element {
  return (
    <AppContainer>
      <WelcomeScreen />
    </AppContainer>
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
