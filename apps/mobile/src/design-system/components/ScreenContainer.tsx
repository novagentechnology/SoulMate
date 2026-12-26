import React from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useTheme } from '../theme';

export interface ScreenContainerProps {
  readonly children: React.ReactNode;
  readonly scroll?: boolean;
  readonly edges?: readonly Edge[];
  readonly contentContainerStyle?: ViewStyle;
  readonly testID?: string;
}

const DEFAULT_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Reusable safe-area, theme-aware screen container (MOB-006).
 *
 * Uses `react-native-safe-area-context` for Android edge-to-edge cutouts and
 * gesture/3-button navigation bars, with standard 16 dp horizontal margins.
 */
export function ScreenContainer({
  children,
  scroll = false,
  edges = DEFAULT_EDGES,
  contentContainerStyle,
  testID,
}: ScreenContainerProps): React.JSX.Element {
  const { colors, isDark, layout } = useTheme();

  return (
    <SafeAreaView
      testID={testID}
      edges={edges}
      style={[styles.safeArea, { backgroundColor: colors.surface.canvas }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: layout.screenHorizontalMargin,
              paddingVertical: layout.spacing.lg,
            },
            contentContainerStyle,
          ]}
        >
          {children}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.staticContent,
            {
              paddingHorizontal: layout.screenHorizontalMargin,
              paddingVertical: layout.spacing.lg,
            },
            contentContainerStyle,
          ]}
        >
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  staticContent: {
    flex: 1,
  },
});
