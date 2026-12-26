import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { render, screen } from '@testing-library/react-native';

import {
  AppShell,
  createInitialNavigationState,
  navigateAuthenticated,
  navigatePublic,
  selectTab,
} from '../../app/navigation';
import { ThemeProvider } from '../../design-system';
import { MIN_TOUCH_TARGET_DP } from '../../design-system/tokens';
import { EN_MESSAGES, getLocaleDirection, resolveLocaleCode, t } from './index';

const TEST_METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const AUTH_OPEN = { isAuthenticated: true, isAppLocked: false };
const UNAUTH = { isAuthenticated: false, isAppLocked: false };
const AUTH_LOCKED = { isAuthenticated: true, isAppLocked: true };

async function renderAuditedScreen(
  node: React.ReactElement,
  theme: 'light' | 'dark'
): Promise<ReturnType<typeof render>> {
  return render(
    <SafeAreaProvider initialMetrics={TEST_METRICS}>
      <ThemeProvider initialPreference={theme}>{node}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('i18n foundation & RTL direction helper (MOB-048)', () => {
  it('contains non-empty baseline English strings for every key', () => {
    const entries = Object.entries(EN_MESSAGES);
    expect(entries.length).toBeGreaterThanOrEqual(20);
    for (const [, value] of entries) {
      expect(typeof value).toBe('string');
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it('normalizes locale tags and identifies RTL vs LTR direction safely', () => {
    expect(resolveLocaleCode('en-US')).toBe('en');
    expect(resolveLocaleCode('ta_LK')).toBe('ta');
    expect(resolveLocaleCode('')).toBe('en');
    expect(resolveLocaleCode(null)).toBe('en');
    expect(resolveLocaleCode('12345')).toBe('en');

    expect(getLocaleDirection('en')).toBe('ltr');
    expect(getLocaleDirection('ta-LK')).toBe('ltr');
    expect(getLocaleDirection('si-LK')).toBe('ltr');
    expect(getLocaleDirection('ar-SA')).toBe('rtl');
    expect(getLocaleDirection('ur-PK')).toBe('rtl');
    expect(getLocaleDirection('he-IL')).toBe('rtl');
    expect(getLocaleDirection(undefined)).toBe('ltr');
  });

  it('interpolates parameters safely and falls back to English for unknown locales', () => {
    expect(t('bootstrap.variant', { variant: 'production' }, 'fr-FR')).toBe('Variant: production');
    expect(t('shell.chat.message', { conversationId: VALID_UUID })).toBe(`Thread ${VALID_UUID}`);
    // Missing parameter leaves placeholder visible instead of rendering "undefined".
    expect(t('bootstrap.variant', {})).toBe('Variant: {variant}');
  });
});

describe('Incremental screen accessibility audit matrix (MOB-048)', () => {
  const initial = createInitialNavigationState();

  const TRACKED_SCREENS = [
    {
      name: 'Public Welcome',
      state: initial,
      gate: UNAUTH,
      expectedHeader: 'SoulMate',
    },
    {
      name: 'Public Onboarding',
      state: navigatePublic(initial, 'onboarding'),
      gate: UNAUTH,
      expectedHeader: 'Private by design',
    },
    {
      name: 'App Lock Gate',
      state: initial,
      gate: AUTH_LOCKED,
      expectedHeader: 'SoulMate is locked',
    },
    {
      name: 'Authenticated Chats Tab',
      state: selectTab(initial, 'chats', AUTH_OPEN),
      gate: AUTH_OPEN,
      expectedHeader: 'Chats',
    },
    {
      name: 'Authenticated Conversation Detail',
      state: navigateAuthenticated(
        initial,
        { kind: 'chat', conversationId: VALID_UUID },
        AUTH_OPEN
      ),
      gate: AUTH_OPEN,
      expectedHeader: 'Conversation',
    },
    {
      name: 'Authenticated Calls Tab',
      state: selectTab(initial, 'calls', AUTH_OPEN),
      gate: AUTH_OPEN,
      expectedHeader: 'Calls',
    },
    {
      name: 'Authenticated Contacts Tab',
      state: selectTab(initial, 'contacts', AUTH_OPEN),
      gate: AUTH_OPEN,
      expectedHeader: 'Contacts',
    },
    {
      name: 'Authenticated Settings Tab',
      state: selectTab(initial, 'settings', AUTH_OPEN),
      gate: AUTH_OPEN,
      expectedHeader: 'Settings',
    },
  ] as const;

  for (const theme of ['light', 'dark'] as const) {
    for (const entry of TRACKED_SCREENS) {
      it(`audits "${entry.name}" (${theme}) for header, touch targets, and font scaling`, async () => {
        await renderAuditedScreen(
          <AppShell
            state={entry.state}
            gate={entry.gate}
            onSelectTab={jest.fn()}
            onStartOnboarding={jest.fn()}
            onUnlockRequest={jest.fn()}
          />,
          theme
        );

        const header = screen.getByRole('header', { name: entry.expectedHeader });
        expect(header.props.allowFontScaling).not.toBe(false);

        const interactive = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('tab')];
        for (const control of interactive) {
          expect(typeof control.props.accessibilityLabel).toBe('string');
          expect(control.props.accessibilityLabel.trim().length).toBeGreaterThan(0);

          const styleObj = Array.isArray(control.props.style)
            ? Object.assign({}, ...control.props.style)
            : control.props.style;
          if (styleObj && typeof styleObj.minHeight === 'number') {
            expect(styleObj.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_DP);
          }
        }
      });
    }
  }
});
