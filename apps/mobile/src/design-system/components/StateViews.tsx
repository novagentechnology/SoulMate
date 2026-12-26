import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { Button } from './Button';

export interface LoadingIndicatorProps {
  readonly label?: string;
  readonly testID?: string;
}

export function LoadingIndicator({
  label = 'Loading…',
  testID,
}: LoadingIndicatorProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[styles.centered, { padding: layout.spacing.xxl, gap: layout.spacing.md }]}
    >
      <ActivityIndicator size="large" color={colors.brand.primaryText} />
      <Text style={[typography.body, styles.centerText, { color: colors.text.muted }]}>
        {label}
      </Text>
    </View>
  );
}

export interface EmptyStateProps {
  readonly title: string;
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly testID?: string;
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  testID,
}: EmptyStateProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  return (
    <View
      testID={testID}
      style={[styles.centered, { padding: layout.spacing.xxl, gap: layout.spacing.md }]}
    >
      <Text
        accessibilityRole="header"
        style={[typography.h2, styles.centerText, { color: colors.text.primary }]}
      >
        {title}
      </Text>
      <Text style={[typography.body, styles.centerText, { color: colors.text.muted }]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          testID={testID ? `${testID}-action` : undefined}
        />
      ) : null}
    </View>
  );
}

export interface ErrorBannerProps {
  readonly message: string;
  readonly correlationId?: string | null;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
  readonly testID?: string;
}

export function ErrorBanner({
  message,
  correlationId,
  retryLabel = 'Retry',
  onRetry,
  testID,
}: ErrorBannerProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="assertive"
      style={[
        styles.banner,
        {
          backgroundColor: colors.surface.elevated,
          borderColor: colors.status.dangerText,
          borderRadius: layout.radii.card,
          padding: layout.spacing.lg,
          gap: layout.spacing.sm,
        },
      ]}
    >
      <Text
        accessibilityRole="alert"
        style={[typography.bodyStrong, { color: colors.status.dangerText }]}
      >
        {message}
      </Text>
      {correlationId ? (
        <Text style={[typography.caption, typography.tabular, { color: colors.text.muted }]}>
          Ref: {correlationId}
        </Text>
      ) : null}
      {onRetry ? (
        <Button
          variant="ghost"
          label={retryLabel}
          onPress={onRetry}
          testID={testID ? `${testID}-retry` : undefined}
        />
      ) : null}
    </View>
  );
}

export interface OfflineBannerProps {
  readonly message?: string;
  readonly testID?: string;
}

export function OfflineBanner({
  message = 'Offline — messages will send when reconnected',
  testID,
}: OfflineBannerProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.offlineBar,
        {
          backgroundColor: colors.surface.elevated,
          borderBottomColor: colors.status.warningText,
          paddingHorizontal: layout.screenHorizontalMargin,
          paddingVertical: layout.spacing.sm,
        },
      ]}
    >
      <Text
        accessibilityRole="alert"
        style={[typography.caption, styles.centerText, { color: colors.status.warningText }]}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  banner: {
    borderWidth: 1,
    width: '100%',
  },
  offlineBar: {
    borderBottomWidth: 2,
    width: '100%',
  },
});
