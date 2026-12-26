import { canRouteDeepLink, parseAllowedDeepLink } from './linking';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('parseAllowedDeepLink', () => {
  it('accepts allowlisted production deep links with exact scheme and valid UUID', () => {
    expect(parseAllowedDeepLink('soulmate://chats', 'production')).toEqual({ kind: 'chats' });
    expect(
      parseAllowedDeepLink(`soulmate://chats/${VALID_UUID.toUpperCase()}`, 'production')
    ).toEqual({
      kind: 'chat',
      conversationId: VALID_UUID,
    });
    expect(parseAllowedDeepLink('soulmate://calls', 'production')).toEqual({ kind: 'calls' });
    expect(parseAllowedDeepLink('soulmate://contacts', 'production')).toEqual({ kind: 'contacts' });
    expect(parseAllowedDeepLink('soulmate://settings', 'production')).toEqual({ kind: 'settings' });
  });

  it('accepts allowlisted development deep links using soulmate-dev scheme', () => {
    expect(parseAllowedDeepLink(`soulmate-dev://chats/${VALID_UUID}`, 'development')).toEqual({
      kind: 'chat',
      conversationId: VALID_UUID,
    });
  });

  it('rejects cross-variant, web, and dangerous schemes', () => {
    expect(parseAllowedDeepLink('soulmate-dev://chats', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://chats', 'development')).toBeNull();
    expect(parseAllowedDeepLink('https://soulmate.example/chats', 'production')).toBeNull();
    expect(parseAllowedDeepLink('javascript:alert(1)', 'production')).toBeNull();
    expect(parseAllowedDeepLink('intent://chats#Intent;end', 'production')).toBeNull();
  });

  it('rejects malformed URLs, credentials, query strings, fragments, traversal, and invalid UUIDs', () => {
    expect(parseAllowedDeepLink(undefined, 'production')).toBeNull();
    expect(parseAllowedDeepLink(null, 'production')).toBeNull();
    expect(parseAllowedDeepLink('', 'production')).toBeNull();
    expect(parseAllowedDeepLink('not a url', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://user:pass@chats', 'production')).toBeNull();
    expect(
      parseAllowedDeepLink('soulmate://chats?next=https://evil.test', 'production')
    ).toBeNull();
    expect(parseAllowedDeepLink('soulmate://chats#frag', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://chats/../settings', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://chats/%2e%2e/settings', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://chats/not-a-uuid', 'production')).toBeNull();
    expect(parseAllowedDeepLink(`soulmate://chats/${VALID_UUID}/extra`, 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://admin', 'production')).toBeNull();
    expect(parseAllowedDeepLink('soulmate://calls/extra', 'production')).toBeNull();
    expect(parseAllowedDeepLink(`soulmate://${'a'.repeat(300)}`, 'production')).toBeNull();
  });
});

describe('canRouteDeepLink', () => {
  const target = parseAllowedDeepLink(`soulmate://chats/${VALID_UUID}`, 'production');

  it('allows routing only when target is valid, authenticated, and unlocked', () => {
    expect(canRouteDeepLink(target, { isAuthenticated: true, isAppLocked: false })).toBe(true);
    expect(canRouteDeepLink(target, { isAuthenticated: false, isAppLocked: false })).toBe(false);
    expect(canRouteDeepLink(target, { isAuthenticated: true, isAppLocked: true })).toBe(false);
    expect(canRouteDeepLink(null, { isAuthenticated: true, isAppLocked: false })).toBe(false);
  });
});
