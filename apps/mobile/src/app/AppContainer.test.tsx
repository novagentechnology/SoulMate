import React from 'react';
import { Text } from 'react-native';
import { type Metrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { render, screen } from '@testing-library/react-native';

import { useTheme } from '../design-system';
import { AppContainer } from './AppContainer';

const CUTOUT_GESTURE_METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 24 },
};

const THREE_BUTTON_ROTATED_METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 844, height: 390 },
  insets: { top: 0, left: 32, right: 48, bottom: 0 },
};

function ProviderProbe(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { mode } = useTheme();
  return (
    <Text testID="probe">{`${mode}:${insets.top}:${insets.right}:${insets.bottom}:${insets.left}`}</Text>
  );
}

describe('AppContainer', () => {
  it('provides safe-area cutout/gesture insets and theme context to descendants', async () => {
    await render(
      <AppContainer initialSafeAreaMetrics={CUTOUT_GESTURE_METRICS} initialThemePreference="dark">
        <ProviderProbe />
      </AppContainer>
    );

    expect(screen.getByTestId('probe').props.children).toBe('dark:44:0:24:0');
  });

  it('propagates rotated 3-button navigation bar insets correctly', async () => {
    await render(
      <AppContainer
        initialSafeAreaMetrics={THREE_BUTTON_ROTATED_METRICS}
        initialThemePreference="light"
      >
        <ProviderProbe />
      </AppContainer>
    );

    expect(screen.getByTestId('probe').props.children).toBe('light:0:48:0:32');
  });
});
