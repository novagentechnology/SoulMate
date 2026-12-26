import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../core/i18n';
import { EmptyState, MAX_CHROME_FONT_SCALE, ScreenContainer, useTheme } from '../../design-system';
import {
  type AuthenticatedRoute,
  type DeepLinkGateState,
  MAIN_TABS,
  type MainTabRoute,
  type NavigationState,
} from './routes';

const TAB_LABELS: Record<MainTabRoute, string> = {
  chats: t('nav.tab.chats'),
  calls: t('nav.tab.calls'),
  contacts: t('nav.tab.contacts'),
  settings: t('nav.tab.settings'),
};

export interface AppShellProps {
  readonly state: NavigationState;
  readonly gate: DeepLinkGateState;
  readonly onSelectTab: (tab: MainTabRoute) => void;
  readonly onStartOnboarding: () => void;
  readonly onUnlockRequest?: () => void;
  readonly testID?: string;
}

function renderAuthenticatedBody(
  top: AuthenticatedRoute,
  onSelectTab: (tab: MainTabRoute) => void
): React.JSX.Element {
  switch (top.kind) {
    case 'chat':
      return (
        <EmptyState
          testID="shell-chat-detail"
          title={t('shell.chat.title')}
          message={t('shell.chat.message', { conversationId: top.conversationId })}
          actionLabel={t('shell.chat.back')}
          onAction={() => onSelectTab('chats')}
        />
      );
    case 'calls':
      return (
        <EmptyState
          testID="shell-calls"
          title={t('shell.calls.title')}
          message={t('shell.calls.message')}
        />
      );
    case 'contacts':
      return (
        <EmptyState
          testID="shell-contacts"
          title={t('shell.contacts.title')}
          message={t('shell.contacts.message')}
        />
      );
    case 'settings':
      return (
        <EmptyState
          testID="shell-settings"
          title={t('shell.settings.title')}
          message={t('shell.settings.message')}
        />
      );
    case 'chats':
    default:
      return (
        <EmptyState
          testID="shell-chats"
          title={t('shell.chats.title')}
          message={t('shell.chats.message')}
        />
      );
  }
}

/**
 * Public, locked, and authenticated navigation shell (MOB-007).
 *
 * Uses test-injectable `gate` state until real auth session persistence lands in MOB-011.
 * Enforces strict rendering separation so locked or unauthenticated states never mount
 * authenticated tab content.
 */
export function AppShell({
  state,
  gate,
  onSelectTab,
  onStartOnboarding,
  onUnlockRequest,
  testID,
}: AppShellProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();

  if (gate.isAppLocked) {
    return (
      <ScreenContainer testID={testID ?? 'shell-locked'}>
        <EmptyState
          testID="lock-gate"
          title={t('shell.lock.title')}
          message={t('shell.lock.message')}
          actionLabel={onUnlockRequest ? t('shell.lock.unlock') : undefined}
          onAction={onUnlockRequest}
        />
      </ScreenContainer>
    );
  }

  if (!gate.isAuthenticated) {
    return (
      <ScreenContainer testID={testID ?? 'shell-public'}>
        {state.publicRoute === 'onboarding' ? (
          <EmptyState
            testID="public-onboarding"
            title={t('shell.onboarding.title')}
            message={t('shell.onboarding.message')}
          />
        ) : (
          <EmptyState
            testID="public-welcome"
            title={t('brand.name')}
            message={t('brand.tagline')}
            actionLabel={t('shell.public.getStarted')}
            onAction={onStartOnboarding}
          />
        )}
      </ScreenContainer>
    );
  }

  const topRoute = state.authStack[state.authStack.length - 1] ?? { kind: 'chats' as const };

  return (
    <ScreenContainer testID={testID ?? 'shell-authenticated'} contentContainerStyle={styles.fill}>
      <View style={styles.body}>{renderAuthenticatedBody(topRoute, onSelectTab)}</View>
      <View
        accessibilityRole="tablist"
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.surface.elevated,
            borderTopColor: colors.border.subtle,
            paddingVertical: layout.spacing.xs,
          },
        ]}
      >
        {MAIN_TABS.map((tab) => {
          const selected = state.activeTab === tab;
          return (
            <Pressable
              key={tab}
              testID={`tab-${tab}`}
              accessibilityRole="tab"
              accessibilityLabel={TAB_LABELS[tab]}
              accessibilityState={{ selected }}
              onPress={() => onSelectTab(tab)}
              style={[
                styles.tabButton,
                {
                  minHeight: layout.minTouchTargetDp,
                  borderTopColor: selected ? colors.brand.primaryText : 'transparent',
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
                style={[
                  typography.caption,
                  {
                    color: selected ? colors.brand.primaryText : colors.text.muted,
                    fontWeight: selected ? '600' : '400',
                  },
                ]}
              >
                {TAB_LABELS[tab]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  fill: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
  },
});
