import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../../design-system';
import { MIN_TOUCH_TARGET_DP } from '../../design-system/tokens';
import {
  applyDeepLink,
  AppShell,
  createInitialNavigationState,
  goBack,
  navigateAuthenticated,
  navigatePublic,
  restoreNavigationState,
  selectTab,
  serializeNavigationState,
} from './index';

const TEST_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const AUTH_OPEN = { isAuthenticated: true, isAppLocked: false };
const UNAUTH = { isAuthenticated: false, isAppLocked: false };
const AUTH_LOCKED = { isAuthenticated: true, isAppLocked: true };

async function renderShell(node: React.ReactElement): Promise<ReturnType<typeof render>> {
  return render(
    <SafeAreaProvider initialMetrics={TEST_METRICS}>
      <ThemeProvider initialPreference="dark">{node}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Navigation state guards, deep links, restore, and back handling (MOB-007)', () => {
  it('denies unauthorized and locked transitions without mutating state', () => {
    const initial = createInitialNavigationState();

    expect(selectTab(initial, 'settings', UNAUTH)).toBe(initial);
    expect(selectTab(initial, 'settings', AUTH_LOCKED)).toBe(initial);

    expect(
      navigateAuthenticated(initial, { kind: 'chat', conversationId: VALID_UUID }, UNAUTH)
    ).toBe(initial);
    expect(
      navigateAuthenticated(initial, { kind: 'chat', conversationId: VALID_UUID }, AUTH_LOCKED)
    ).toBe(initial);
    expect(
      navigateAuthenticated(initial, { kind: 'chat', conversationId: 'invalid-id' }, AUTH_OPEN)
    ).toBe(initial);
  });

  it('routes allowlisted deep links only when authenticated and unlocked', () => {
    const initial = createInitialNavigationState();

    expect(applyDeepLink(initial, `soulmate://chats/${VALID_UUID}`, 'production', UNAUTH)).toEqual({
      state: initial,
      accepted: false,
    });
    expect(
      applyDeepLink(initial, `soulmate://chats/${VALID_UUID}`, 'production', AUTH_LOCKED)
    ).toEqual({
      state: initial,
      accepted: false,
    });
    expect(applyDeepLink(initial, 'soulmate://unknown', 'production', AUTH_OPEN)).toEqual({
      state: initial,
      accepted: false,
    });
    expect(applyDeepLink(initial, 'soulmate-dev://chats', 'production', AUTH_OPEN)).toEqual({
      state: initial,
      accepted: false,
    });

    const accepted = applyDeepLink(
      initial,
      `soulmate://chats/${VALID_UUID}`,
      'production',
      AUTH_OPEN
    );
    expect(accepted.accepted).toBe(true);
    expect(accepted.state.activeTab).toBe('chats');
    expect(accepted.state.authStack).toEqual([
      { kind: 'chats' },
      { kind: 'chat', conversationId: VALID_UUID },
    ]);
  });

  it('restores valid state across process restart and discards corrupt or unauthorized snapshots', () => {
    const initial = createInitialNavigationState();
    const withChat = navigateAuthenticated(
      initial,
      { kind: 'chat', conversationId: VALID_UUID },
      AUTH_OPEN
    );
    const snapshot = serializeNavigationState(withChat);

    expect(restoreNavigationState(snapshot, AUTH_OPEN)).toEqual(withChat);
    // Unauthorized restore must never preserve authenticated stack.
    expect(restoreNavigationState(snapshot, UNAUTH)).toEqual(createInitialNavigationState());
    // Corrupt / malformed JSON fails closed to initial state.
    expect(restoreNavigationState('{bad-json', AUTH_OPEN)).toEqual(createInitialNavigationState());
    expect(restoreNavigationState(null, AUTH_OPEN)).toEqual(createInitialNavigationState());
    // Invalid route entries inside authStack are stripped cleanly.
    const tampered = JSON.stringify({
      activeTab: 'settings',
      publicRoute: 'welcome',
      authStack: [{ kind: 'admin' }, { kind: 'chat', conversationId: 'not-uuid' }],
    });
    expect(restoreNavigationState(tampered, AUTH_OPEN)).toEqual({
      activeTab: 'settings',
      publicRoute: 'welcome',
      authStack: [{ kind: 'settings' }],
    });
  });

  it('handles back navigation within active auth boundary without escaping to public stack', () => {
    const initial = createInitialNavigationState();
    const inChat = navigateAuthenticated(
      initial,
      { kind: 'chat', conversationId: VALID_UUID },
      AUTH_OPEN
    );

    const popped = goBack(inChat, AUTH_OPEN);
    expect(popped.handled).toBe(true);
    expect(popped.state.authStack).toEqual([{ kind: 'chats' }]);

    const onSettings = selectTab(initial, 'settings', AUTH_OPEN);
    const backToChats = goBack(onSettings, AUTH_OPEN);
    expect(backToChats.handled).toBe(true);
    expect(backToChats.state.activeTab).toBe('chats');

    expect(goBack(initial, AUTH_OPEN).handled).toBe(false);

    const onboarding = navigatePublic(initial, 'onboarding');
    const backToWelcome = goBack(onboarding, UNAUTH);
    expect(backToWelcome.handled).toBe(true);
    expect(backToWelcome.state.publicRoute).toBe('welcome');
  });

  it('renders strict public, locked, and authenticated AppShell surfaces with accessible tabs', async () => {
    const onSelectTab = jest.fn();
    const onStartOnboarding = jest.fn();
    const onUnlock = jest.fn();
    const initial = createInitialNavigationState();

    // Public state must never render tabs.
    await renderShell(
      <AppShell
        state={initial}
        gate={UNAUTH}
        onSelectTab={onSelectTab}
        onStartOnboarding={onStartOnboarding}
      />
    );
    expect(screen.getByTestId('public-welcome')).toBeTruthy();
    expect(screen.queryByTestId('tab-chats')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
    expect(onStartOnboarding).toHaveBeenCalledTimes(1);

    // Locked state must never render authenticated tabs.
    await renderShell(
      <AppShell
        state={initial}
        gate={AUTH_LOCKED}
        onSelectTab={onSelectTab}
        onStartOnboarding={onStartOnboarding}
        onUnlockRequest={onUnlock}
      />
    );
    expect(screen.getByTestId('lock-gate')).toBeTruthy();
    expect(screen.queryByTestId('tab-chats')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(onUnlock).toHaveBeenCalledTimes(1);

    // Authenticated state renders accessible 48 dp tabs.
    await renderShell(
      <AppShell
        state={selectTab(initial, 'contacts', AUTH_OPEN)}
        gate={AUTH_OPEN}
        onSelectTab={onSelectTab}
        onStartOnboarding={onStartOnboarding}
      />
    );
    expect(screen.getByTestId('shell-contacts')).toBeTruthy();
    const contactsTab = screen.getByRole('tab', { name: 'Contacts' });
    expect(contactsTab.props.accessibilityState).toEqual({ selected: true });
    const tabStyle = Object.assign({}, ...contactsTab.props.style);
    expect(tabStyle.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_DP);

    await fireEvent.press(screen.getByRole('tab', { name: 'Settings' }));
    expect(onSelectTab).toHaveBeenCalledWith('settings');
  });
});
