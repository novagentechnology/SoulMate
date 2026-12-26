/**
 * TEST-ONLY CONTRACT FIXTURES — NEVER IMPORT IN PRODUCTION CODE.
 * Strictly mirrors merged `contracts/openapi/soulmate-v1.yaml` schemas.
 * Kept separate from `src/core/api/index.ts`.
 */

import type { FetchLike } from '../apiClient';
import type {
  AuthTokenResponse,
  ErrorResponse,
  OtpRequestResponse,
  UserProfile,
  UserSettings,
} from '../apiTypes';

export const fixtureUserProfile: UserProfile = {
  id: '01941234-5678-7abc-8def-000000000001',
  username: 'soulmate_dev',
  displayName: 'SoulMate Test User',
  statusMessage: 'Beyond Messages',
  avatarAttachmentId: null,
  lastSeenAt: '2026-12-26T06:00:00Z',
};

export const fixtureOtpRequestResponse: OtpRequestResponse = {
  status: 'ACCEPTED',
  retryAfterSeconds: 60,
};

export const fixtureAuthTokenResponse: AuthTokenResponse = {
  accessToken: 'fixture-access-token-not-real',
  expiresInSeconds: 900,
  refreshToken: 'fixture-refresh-token-not-real-0123456789abcdef',
  deviceId: '01941234-5678-7abc-8def-000000000099',
  user: fixtureUserProfile,
};

export const fixtureUserSettings: UserSettings = {
  profilePhotoVisibility: 'CONTACTS',
  statusVisibility: 'CONTACTS',
  lastSeenVisibility: 'CONTACTS',
  phoneDiscoveryVisibility: 'CONTACTS',
  readReceiptsEnabled: true,
  messagePreviewsEnabled: true,
  aiAssistantOptIn: false,
  themePreference: 'SYSTEM',
};

export function createFixtureErrorResponse(
  code: string,
  message: string,
  correlationId = 'corr-fixture-001'
): ErrorResponse {
  return {
    code,
    message,
    correlationId,
    timestamp: '2026-12-26T06:00:00Z',
  };
}

export function createJsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  const headerMap = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const textBody = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => headerMap.get(name.toLowerCase()) ?? null,
    } as Headers,
    text: async () => textBody,
  } as Response;
}

export type FixtureHandler = (url: string, init?: RequestInit) => Promise<Response> | Response;

export function createFixtureFetch(routes: Record<string, FixtureHandler>): FetchLike {
  return async (input, init) => {
    const parsed = new URL(input);
    const key = `${init?.method ?? 'GET'} ${parsed.pathname}`;
    const handler = routes[key];
    if (!handler) {
      return createJsonResponse(
        createFixtureErrorResponse('RESOURCE_NOT_FOUND', `No fixture route for ${key}.`),
        404
      );
    }
    return handler(input, init);
  };
}
