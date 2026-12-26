/**
 * Minimal typed route contract for SoulMate mobile navigation (MOB-004).
 * Full authenticated screen trees and React Navigation wiring are scoped to MOB-007.
 */
export type MainTabRoute = 'chats' | 'calls' | 'contacts' | 'settings';

export type DeepLinkTarget =
  | { readonly kind: 'chats' }
  | { readonly kind: 'chat'; readonly conversationId: string }
  | { readonly kind: 'calls' }
  | { readonly kind: 'contacts' }
  | { readonly kind: 'settings' };

export interface DeepLinkGateState {
  readonly isAuthenticated: boolean;
  readonly isAppLocked: boolean;
}
