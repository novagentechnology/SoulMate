import type { AppVariant } from '../../core/config/envValidation';
import { canRouteDeepLink, parseAllowedDeepLink } from '../linking';
import {
  type AuthenticatedRoute,
  type DeepLinkGateState,
  MAIN_TABS,
  type MainTabRoute,
  type NavigationState,
  type PublicRoute,
} from './routes';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createInitialNavigationState(): NavigationState {
  return {
    activeTab: 'chats',
    publicRoute: 'welcome',
    authStack: [{ kind: 'chats' }],
  };
}

export function isMainTabRoute(value: unknown): value is MainTabRoute {
  return typeof value === 'string' && (MAIN_TABS as readonly string[]).includes(value);
}

function isValidAuthenticatedRoute(value: unknown): value is AuthenticatedRoute {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (
    candidate.kind === 'chats' ||
    candidate.kind === 'calls' ||
    candidate.kind === 'contacts' ||
    candidate.kind === 'settings'
  ) {
    return true;
  }
  if (
    candidate.kind === 'chat' &&
    typeof candidate.conversationId === 'string' &&
    UUID_PATTERN.test(candidate.conversationId)
  ) {
    return true;
  }
  return false;
}

/**
 * Transitions the public onboarding stack without exposing authenticated routes.
 */
export function navigatePublic(state: NavigationState, next: PublicRoute['kind']): NavigationState {
  return {
    ...state,
    publicRoute: next,
  };
}

/**
 * Selects a primary authenticated tab. Fails closed (no-op) when unauthorized or locked.
 */
export function selectTab(
  state: NavigationState,
  tab: MainTabRoute,
  gate: DeepLinkGateState
): NavigationState {
  if (!gate.isAuthenticated || gate.isAppLocked) {
    return state;
  }
  return {
    ...state,
    activeTab: tab,
    authStack: [{ kind: tab }],
  };
}

/**
 * Pushes an authenticated route onto the active stack.
 * Fails closed when unauthorized, locked, or targeting an invalid conversation ID.
 */
export function navigateAuthenticated(
  state: NavigationState,
  route: AuthenticatedRoute,
  gate: DeepLinkGateState
): NavigationState {
  if (!gate.isAuthenticated || gate.isAppLocked || !isValidAuthenticatedRoute(route)) {
    return state;
  }
  const activeTab: MainTabRoute = route.kind === 'chat' ? 'chats' : route.kind;
  const top = state.authStack[state.authStack.length - 1];
  if (
    top &&
    top.kind === route.kind &&
    (route.kind !== 'chat' || (top.kind === 'chat' && top.conversationId === route.conversationId))
  ) {
    return state;
  }
  return {
    ...state,
    activeTab,
    authStack: [...state.authStack, route],
  };
}

/**
 * Applies a validated deep link strictly through `parseAllowedDeepLink` + `canRouteDeepLink`.
 * Invalid links, cross-variant links, unauthenticated, or locked states leave navigation unchanged.
 */
export function applyDeepLink(
  state: NavigationState,
  rawUrl: string | null | undefined,
  variant: AppVariant,
  gate: DeepLinkGateState
): { readonly state: NavigationState; readonly accepted: boolean } {
  const target = parseAllowedDeepLink(rawUrl, variant);
  if (!canRouteDeepLink(target, gate)) {
    return { state, accepted: false };
  }
  if (target.kind === 'chat') {
    return {
      accepted: true,
      state: {
        ...state,
        activeTab: 'chats',
        authStack: [{ kind: 'chats' }, target],
      },
    };
  }
  return {
    accepted: true,
    state: {
      ...state,
      activeTab: target.kind,
      authStack: [{ kind: target.kind }],
    },
  };
}

/**
 * Handles Android hardware/gesture back navigation safely inside the active auth boundary.
 * Returns `handled: false` at root so OS default exit behavior applies cleanly.
 */
export function goBack(
  state: NavigationState,
  gate: DeepLinkGateState
): { readonly state: NavigationState; readonly handled: boolean } {
  if (!gate.isAuthenticated || gate.isAppLocked) {
    if (state.publicRoute === 'onboarding' && !gate.isAppLocked) {
      return {
        state: { ...state, publicRoute: 'welcome' },
        handled: true,
      };
    }
    return { state, handled: false };
  }

  if (state.authStack.length > 1) {
    const nextStack = state.authStack.slice(0, -1);
    const nextTop = nextStack[nextStack.length - 1] ?? { kind: 'chats' as const };
    const nextTab: MainTabRoute = nextTop.kind === 'chat' ? 'chats' : nextTop.kind;
    return {
      state: { ...state, activeTab: nextTab, authStack: nextStack },
      handled: true,
    };
  }

  if (state.activeTab !== 'chats') {
    return {
      state: { ...state, activeTab: 'chats', authStack: [{ kind: 'chats' }] },
      handled: true,
    };
  }

  return { state, handled: false };
}

/**
 * Serializes non-sensitive navigation state for process-restart restoration.
 * Never store tokens, message previews, or PII here.
 */
export function serializeNavigationState(state: NavigationState): string {
  return JSON.stringify(state);
}

/**
 * Fail-closed restoration after OS process death.
 * Discards malformed JSON, invalid routes, or unauthorized authenticated stacks.
 */
export function restoreNavigationState(
  rawSerialized: string | null | undefined,
  gate: DeepLinkGateState
): NavigationState {
  const fallback = createInitialNavigationState();
  if (typeof rawSerialized !== 'string' || rawSerialized.trim() === '') {
    return fallback;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawSerialized);
  } catch {
    return fallback;
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return fallback;
  }

  const candidate = parsed as Record<string, unknown>;
  const publicRoute: PublicRoute['kind'] =
    candidate.publicRoute === 'onboarding' ? 'onboarding' : 'welcome';

  if (!gate.isAuthenticated) {
    return {
      ...fallback,
      publicRoute,
    };
  }

  const activeTab: MainTabRoute = isMainTabRoute(candidate.activeTab)
    ? candidate.activeTab
    : 'chats';

  const rawStack = Array.isArray(candidate.authStack) ? candidate.authStack : [];
  const validStack = rawStack.filter(isValidAuthenticatedRoute).slice(-8);

  if (validStack.length === 0) {
    return {
      activeTab,
      publicRoute: 'welcome',
      authStack: [{ kind: activeTab }],
    };
  }

  return {
    activeTab,
    publicRoute: 'welcome',
    authStack: validStack,
  };
}
