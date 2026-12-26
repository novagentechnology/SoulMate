import React from 'react';
import { type Metrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, type ThemePreference } from '../design-system';
import { ErrorBoundary } from './ErrorBoundary';

export interface AppContainerProps {
  readonly children: React.ReactNode;
  readonly initialSafeAreaMetrics?: Metrics | null;
  readonly initialThemePreference?: ThemePreference;
  readonly onRootError?: (error: Error, componentStack: string | null | undefined) => void;
}

/**
 * Root composition container for SoulMate Mobile (MOB-004).
 * Orders providers cleanly: ErrorBoundary -> SafeAreaProvider -> ThemeProvider.
 */
export function AppContainer({
  children,
  initialSafeAreaMetrics,
  initialThemePreference = 'system',
  onRootError,
}: AppContainerProps): React.JSX.Element {
  return (
    <ErrorBoundary onError={onRootError}>
      <SafeAreaProvider initialMetrics={initialSafeAreaMetrics}>
        <ThemeProvider initialPreference={initialThemePreference}>{children}</ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
