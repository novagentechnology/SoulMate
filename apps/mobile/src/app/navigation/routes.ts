/**
 * Typed route contracts for SoulMate mobile navigation (MOB-004 + MOB-007).
 *
 * Strictly separates public routes (`welcome`, `onboarding`) from authenticated
 * routes (`chats`, `chat`, `calls`, `contacts`, `settings`). Real auth tokens
 * and backend authentication are scoped to MOB-011.
 */
export type MainTabRoute = 'chats' | 'calls' | 'contacts' | 'settings';

export const MAIN_TABS: readonly MainTabRoute[] = ['chats', 'calls', 'contacts', 'settings'];

export type PublicRoute = { readonly kind: 'welcome' } | { readonly kind: 'onboarding' };

export type DeepLinkTarget =
  | { readonly kind: 'chats' }
  | { readonly kind: 'chat'; readonly conversationId: string }
  | { readonly kind: 'calls' }
  | { readonly kind: 'contacts' }
  | { readonly kind: 'settings' };

export type AuthenticatedRoute = DeepLinkTarget;

export type AppRoute = PublicRoute | AuthenticatedRoute;

export interface DeepLinkGateState {
  readonly isAuthenticated: boolean;
  readonly isAppLocked: boolean;
}

export interface NavigationState {
  readonly activeTab: MainTabRoute;
  readonly publicRoute: PublicRoute['kind'];
  /** Active authenticated stack. Last element is the visible screen. */
  readonly authStack: readonly AuthenticatedRoute[];
}
