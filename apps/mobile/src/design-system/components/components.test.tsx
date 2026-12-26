import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../theme';
import { DARK_COLORS, LIGHT_COLORS, MIN_TOUCH_TARGET_DP } from '../tokens';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingIndicator,
  OfflineBanner,
  ScreenContainer,
  TextField,
} from './index';

const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

async function renderWithTheme(
  node: React.ReactElement,
  preference: 'light' | 'dark' = 'dark'
): Promise<ReturnType<typeof render>> {
  return render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <ThemeProvider initialPreference={preference}>{node}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Design-system reusable UI components (MOB-006)', () => {
  it('Button suppresses rapid duplicate taps and exposes >= 48 dp target & busy/disabled semantics', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button testID="cta" label="Send" onPress={onPress} tapGuardMs={500} />);

    const button = screen.getByRole('button', { name: 'Send' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);

    const flatStyle = Array.isArray(button.props.style)
      ? Object.assign({}, ...button.props.style)
      : button.props.style;
    expect(flatStyle.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_DP);

    const onLoadingPress = jest.fn();
    await renderWithTheme(
      <Button testID="busy-cta" label="Saving" loading onPress={onLoadingPress} />
    );
    const busyBtn = screen.getByRole('button', { name: 'Saving' });
    expect(busyBtn.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(screen.getByTestId('busy-cta-spinner')).toBeTruthy();
    await fireEvent.press(busyBtn);
    expect(onLoadingPress).not.toHaveBeenCalled();

    const onDisabledPress = jest.fn();
    await renderWithTheme(<Button label="Disabled" disabled onPress={onDisabledPress} />);
    const disabledBtn = screen.getByRole('button', { name: 'Disabled' });
    expect(disabledBtn.props.accessibilityState).toEqual({ disabled: true, busy: false });
    await fireEvent.press(disabledBtn);
    expect(onDisabledPress).not.toHaveBeenCalled();
  });

  it('TextField enforces focus, error alerts, disabled keyboard state, and light/dark tokens', async () => {
    await renderWithTheme(
      <TextField
        label="Phone number"
        helperText="Include country code"
        returnKeyType="done"
        keyboardType="phone-pad"
      />,
      'light'
    );

    const input = screen.getByLabelText('Phone number');
    expect(input.props.editable).toBe(true);
    expect(input.props.returnKeyType).toBe('done');
    expect(screen.getByText('Include country code')).toBeTruthy();

    await fireEvent(input, 'focus');
    const focusedStyle = Object.assign({}, ...input.props.style);
    expect(focusedStyle.borderColor).toBe(LIGHT_COLORS.input.focusRing);

    await renderWithTheme(
      <TextField label="Username" errorText="Already taken" disabled />,
      'dark'
    );
    const errorInput = screen.getByLabelText('Username');
    expect(errorInput.props.editable).toBe(false);
    expect(errorInput.props.accessibilityState).toEqual({ disabled: true });
    expect(screen.getByRole('alert', { name: 'Already taken' })).toBeTruthy();
    const errorStyle = Object.assign({}, ...errorInput.props.style);
    expect(errorStyle.borderColor).toBe(DARK_COLORS.status.dangerText);
  });

  it('ScreenContainer applies light and dark canvas backgrounds with safe-area support', async () => {
    await renderWithTheme(
      <ScreenContainer testID="light-screen" scroll>
        <Text>Hello Light</Text>
      </ScreenContainer>,
      'light'
    );
    expect(screen.getByText('Hello Light')).toBeTruthy();
    const lightContainer = screen.getByTestId('light-screen');
    const lightStyle = Object.assign({}, ...lightContainer.props.style);
    expect(lightStyle.backgroundColor).toBe(LIGHT_COLORS.surface.canvas);

    await renderWithTheme(
      <ScreenContainer testID="dark-screen">
        <Text>Hello Dark</Text>
      </ScreenContainer>,
      'dark'
    );
    const darkContainer = screen.getByTestId('dark-screen');
    const darkStyle = Object.assign({}, ...darkContainer.props.style);
    expect(darkStyle.backgroundColor).toBe(DARK_COLORS.surface.canvas);
  });

  it('renders Loading, Empty, Error (with correlation ID & retry), and Offline states accessibly', async () => {
    const onEmptyAction = jest.fn();
    const onRetry = jest.fn();

    await renderWithTheme(
      <>
        <LoadingIndicator label="Syncing chats" />
        <EmptyState
          testID="empty"
          title="No conversations yet"
          message="Start a private message with a contact."
          actionLabel="New chat"
          onAction={onEmptyAction}
        />
        <ErrorBanner
          testID="err"
          message="Could not reach SoulMate."
          correlationId="corr-1234"
          onRetry={onRetry}
        />
        <OfflineBanner />
      </>
    );

    expect(
      screen.getByRole('progressbar', { name: 'Syncing chats' }).props.accessibilityState
    ).toEqual({
      busy: true,
    });
    expect(screen.getByRole('header', { name: 'No conversations yet' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'New chat' }));
    expect(onEmptyAction).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('alert', { name: 'Could not reach SoulMate.' })).toBeTruthy();
    expect(screen.getByText('Ref: corr-1234')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('alert', { name: 'Offline — messages will send when reconnected' })
    ).toBeTruthy();
  });

  it('ConfirmDialog handles cancel, destructive confirm, and locks cancel while loading', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    await renderWithTheme(
      <ConfirmDialog
        testID="dlg"
        visible
        destructive
        title="Delete chat?"
        message="This removes local messages."
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByTestId('dlg').props.accessibilityViewIsModal).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    const onCancelBusy = jest.fn();
    await renderWithTheme(
      <ConfirmDialog
        testID="dlg-busy"
        visible
        loading
        title="Deleting…"
        message="Please wait."
        confirmLabel="Delete"
        onConfirm={jest.fn()}
        onCancel={onCancelBusy}
      />
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancelBusy).not.toHaveBeenCalled();
  });
});
