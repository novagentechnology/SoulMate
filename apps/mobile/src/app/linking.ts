import type { AppVariant } from '../core/config/envValidation';
import type { DeepLinkGateState, DeepLinkTarget } from './navigation/routes';

const VARIANT_SCHEME: Record<AppVariant, string> = {
  development: 'soulmate-dev:',
  production: 'soulmate:',
};

/** Canonical UUID pattern (8-4-4-4-12 hex, case-insensitive). */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parses and strictly validates an incoming SoulMate deep link against the
 * allowlisted route set for the active authoritative application variant.
 *
 * Returns `null` (fail-closed) for:
 * - missing/empty/malformed URLs
 * - unsupported or cross-variant schemes (e.g. `http:`, `javascript:`, `soulmate-dev:` in prod)
 * - embedded credentials, query strings, or URL fragments
 * - path traversal (`..`, encoded slashes/dots, empty/extra path segments)
 * - non-UUID conversation identifiers
 */
export function parseAllowedDeepLink(
  rawUrl: string | null | undefined,
  variant: AppVariant
): DeepLinkTarget | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed === '' || trimmed.length > 256) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const expectedProtocol = VARIANT_SCHEME[variant];
  if (parsed.protocol !== expectedProtocol) {
    return null;
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return null;
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    return null;
  }

  // Reject encoded traversal or encoded path separators before decoding segments.
  const rawAfterScheme = trimmed.slice(expectedProtocol.length);
  if (
    !rawAfterScheme.startsWith('//') ||
    /%2e|%2f|%5c|\\/i.test(rawAfterScheme) ||
    rawAfterScheme.includes('..')
  ) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host) {
    return null;
  }

  // Normalize pathname segments without dropping interior empty segments (rejects `//`).
  const rawPath = parsed.pathname;
  const segments = rawPath === '' || rawPath === '/' ? [] : rawPath.slice(1).split('/');
  if (segments.some((seg) => seg === '')) {
    return null;
  }

  switch (host) {
    case 'chats': {
      if (segments.length === 0) {
        return { kind: 'chats' };
      }
      const conversationId = segments[0];
      if (segments.length === 1 && conversationId && UUID_PATTERN.test(conversationId)) {
        return { kind: 'chat', conversationId: conversationId.toLowerCase() };
      }
      return null;
    }
    case 'calls':
      return segments.length === 0 ? { kind: 'calls' } : null;
    case 'contacts':
      return segments.length === 0 ? { kind: 'contacts' } : null;
    case 'settings':
      return segments.length === 0 ? { kind: 'settings' } : null;
    default:
      return null;
  }
}

/**
 * Auth and App-Lock guard for validated deep-link targets.
 * Fails closed whenever the user is unauthenticated or the app is locked.
 */
export function canRouteDeepLink(
  target: DeepLinkTarget | null,
  gate: DeepLinkGateState
): target is DeepLinkTarget {
  if (target === null) {
    return false;
  }
  return gate.isAuthenticated && !gate.isAppLocked;
}
