import React from 'react';
import { AccessibilityInfo, Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { DARK_COLORS, LIGHT_COLORS, MIN_TOUCH_TARGET_DP } from '../tokens';
import { resolveThemeMode, ThemeProvider, useTheme } from './ThemeProvider';

function ThemeProbe(): React.JSX.Element {
  const { colors, layout, mode, preference, reduceMotion, setPreference } = useTheme();
  return (
    <>
      <Text testID="mode">{mode}</Text>
      <Text testID="preference">{preference}</Text>
      <Text testID="canvas">{colors.surface.canvas}</Text>
      <Text testID="primaryText">{colors.brand.primaryText}</Text>
      <Text testID="reduceMotion">{String(reduceMotion)}</Text>
      <Text testID="touchTarget">{String(layout.minTouchTargetDp)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch to light"
        onPress={() => setPreference('light')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch to dark"
        onPress={() => setPreference('dark')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch to system"
        onPress={() => setPreference('system')}
      />
    </>
  );
}

describe('ThemeProvider', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('resolves explicit and system theme modes deterministically', () => {
    expect(resolveThemeMode('light', 'dark')).toBe('light');
    expect(resolveThemeMode('dark', 'light')).toBe('dark');
    expect(resolveThemeMode('system', 'light')).toBe('light');
    expect(resolveThemeMode('system', 'dark')).toBe('dark');
    expect(resolveThemeMode('system', null)).toBe('dark');
    expect(resolveThemeMode('system', undefined)).toBe('dark');
  });

  it('switches between light, dark, and system themes at runtime', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);

    await render(
      <ThemeProvider initialPreference="dark">
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('mode').props.children).toBe('dark');
    expect(screen.getByTestId('canvas').props.children).toBe(DARK_COLORS.surface.canvas);
    expect(screen.getByTestId('primaryText').props.children).toBe(DARK_COLORS.brand.primaryText);
    expect(screen.getByTestId('touchTarget').props.children).toBe(String(MIN_TOUCH_TARGET_DP));

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to light' }));
    expect(screen.getByTestId('mode').props.children).toBe('light');
    expect(screen.getByTestId('canvas').props.children).toBe(LIGHT_COLORS.surface.canvas);
    expect(screen.getByTestId('primaryText').props.children).toBe(LIGHT_COLORS.brand.primaryText);

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to dark' }));
    expect(screen.getByTestId('mode').props.children).toBe('dark');

    await fireEvent.press(screen.getByRole('button', { name: 'Switch to system' }));
    expect(screen.getByTestId('preference').props.children).toBe('system');
  });

  it('tracks reduceMotion setting and cleans up its subscription on unmount', async () => {
    let listener: ((enabled: boolean) => void) | undefined;
    const removeMock = jest.fn();

    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((eventName, handler) => {
      if (eventName === 'reduceMotionChanged') {
        listener = handler as (enabled: boolean) => void;
      }
      return { remove: removeMock } as never;
    });

    const view = await render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('reduceMotion').props.children).toBe('true');
    });

    await act(async () => {
      listener?.(false);
    });
    expect(screen.getByTestId('reduceMotion').props.children).toBe('false');

    await view.unmount();
    expect(removeMock).toHaveBeenCalledTimes(1);
  });

  it('throws a clear error when useTheme() is called outside ThemeProvider', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(render(<ThemeProbe />)).rejects.toThrow(
        /useTheme\(\) must be used within a <ThemeProvider>/
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
