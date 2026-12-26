import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../core/i18n';
import { DARK_COLORS, LAYOUT, TYPOGRAPHY } from '../design-system/tokens';

export interface ErrorBoundaryProps {
  readonly children: React.ReactNode;
  readonly onError?: (error: Error, componentStack: string | null | undefined) => void;
  readonly onReset?: () => void;
  readonly fallbackTitle?: string;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

/**
 * Root and feature-level React Error Boundary (MOB-004).
 *
 * Catches unexpected render errors and renders an accessible retry fallback
 * using verified high-contrast static tokens (safe even if ThemeProvider throws).
 * Never displays raw error messages or stack traces to end users.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.props.onError?.(error, errorInfo.componentStack);
  }

  private readonly handleRetry = (): void => {
    this.props.onReset?.();
    this.setState({ hasError: false });
  };

  public override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle ?? t('error.genericTitle');

    return (
      <View
        testID="error-boundary-fallback"
        accessibilityLiveRegion="assertive"
        style={[styles.container, { backgroundColor: DARK_COLORS.surface.canvas }]}
      >
        <Text
          accessibilityRole="alert"
          style={[TYPOGRAPHY.h1, styles.centered, { color: DARK_COLORS.text.primary }]}
        >
          {title}
        </Text>
        <Text style={[TYPOGRAPHY.body, styles.centered, { color: DARK_COLORS.text.muted }]}>
          {t('error.genericBody')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.tryAgain')}
          onPress={this.handleRetry}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: DARK_COLORS.brand.primaryFill,
              borderRadius: LAYOUT.radii.pill,
              minHeight: LAYOUT.minTouchTargetDp,
              minWidth: 160,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[TYPOGRAPHY.bodyStrong, { color: DARK_COLORS.text.onPrimaryFill }]}>
            {t('common.tryAgain')}
          </Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: LAYOUT.spacing.xxl,
    gap: LAYOUT.spacing.md,
  },
  centered: {
    textAlign: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: LAYOUT.spacing.xxl,
    marginTop: LAYOUT.spacing.sm,
  },
});
