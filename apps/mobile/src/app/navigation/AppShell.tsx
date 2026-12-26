import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState, MAX_CHROME_FONT_SCALE, ScreenContainer, useTheme } from '../../design-system';
import {
  type AuthenticatedRoute,
  type DeepLinkGateState,
  MAIN_TABS,
  type MainTabRoute,
  type NavigationState,
} from './routes';

const TAB_LABELS: Record<MainTabRoute, string> = {
  chats: 'Chats',
  calls: 'Calls',
  contacts: 'Contacts',
  settings: 'Settings',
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
          title="Conversation"
          message={`Thread ${top.conversationId}`}
          actionLabel="Back to chats"
          onAction={() => onSelectTab('chats')}
        />
      );
    case 'calls':
      return (
        <EmptyState
          testID="shell-calls"
          title="Calls"
          message="Call history and calling arrive in later milestones."
        />
      );
    case 'contacts':
      return (
        <EmptyState
          testID="shell-contacts"
          title="Contacts"
          message="Private contact discovery arrives in later milestones."
        />
      );
    case 'settings':
      return (
        <EmptyState
          testID="shell-settings"
          title="Settings"
          message="Account, privacy, and device settings arrive in later milestones."
        />
      );
    case 'chats':
    default:
      return (
        <EmptyState
          testID="shell-chats"
          title="Chats"
          message="No conversations yet. Messaging integration arrives in later milestones."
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
          title="SoulMate is locked"
          message="Unlock to access your conversations and settings."
          actionLabel={onUnlockRequest ? 'Unlock' : undefined}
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
            title="Private by design"
            message="Connect through SoulMate once authentication is enabled."
          />
        ) : (
          <EmptyState
            testID="public-welcome"
            title="SoulMate"
            message="Beyond Messages."
            actionLabel="Get started"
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
