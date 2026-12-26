import { ApiError } from './apiErrors';
import type {
  AuthTokenResponse,
  ErrorResponse,
  OtpRequestResponse,
  ThemePreference,
  UserProfile,
  UserSettings,
  VisibilityScope,
} from './apiTypes';

export const E164_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;
export const SIX_DIGIT_OTP_REGEX = /^\d{6}$/;
export const USERNAME_REGEX = /^[a-z0-9_]{3,32}$/;

const VISIBILITY_SCOPES: readonly VisibilityScope[] = ['EVERYONE', 'CONTACTS', 'NOBODY'];
const THEME_PREFERENCES: readonly ThemePreference[] = ['SYSTEM', 'LIGHT', 'DARK'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === 'boolean';
}

export function isValidE164Phone(phone: string): boolean {
  return E164_PHONE_REGEX.test(phone);
}

export function isValidSixDigitOtp(otp: string): boolean {
  return SIX_DIGIT_OTP_REGEX.test(otp);
}

export function parseErrorResponse(raw: unknown): ErrorResponse | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    !isNonEmptyString(raw.code) ||
    !isNonEmptyString(raw.message) ||
    !isNonEmptyString(raw.correlationId) ||
    !isNonEmptyString(raw.timestamp)
  ) {
    return null;
  }
  if (
    raw.details !== undefined &&
    (!Array.isArray(raw.details) || !raw.details.every((item) => typeof item === 'string'))
  ) {
    return null;
  }
  return {
    code: raw.code,
    message: raw.message,
    correlationId: raw.correlationId,
    timestamp: raw.timestamp,
    ...(raw.details !== undefined ? { details: raw.details as string[] } : {}),
  };
}

function malformed(
  endpoint: string,
  reason: string,
  status: number,
  correlationId: string | null
): never {
  throw new ApiError({
    kind: 'MALFORMED_PAYLOAD',
    message: `Invalid server response for ${endpoint}: ${reason}.`,
    status,
    code: 'CONTRACT_VALIDATION_FAILED',
    correlationId,
    retryable: false,
  });
}

export function parseOtpRequestResponse(
  raw: unknown,
  status: number,
  correlationId: string | null
): OtpRequestResponse {
  if (!isRecord(raw)) {
    malformed('/auth/otp/request', 'expected JSON object', status, correlationId);
  }
  if (!isNonEmptyString(raw.status)) {
    malformed('/auth/otp/request', 'missing status', status, correlationId);
  }
  if (
    typeof raw.retryAfterSeconds !== 'number' ||
    !Number.isInteger(raw.retryAfterSeconds) ||
    raw.retryAfterSeconds < 0
  ) {
    malformed('/auth/otp/request', 'invalid retryAfterSeconds', status, correlationId);
  }
  return {
    status: raw.status,
    retryAfterSeconds: raw.retryAfterSeconds,
  };
}

export function parseUserProfile(
  raw: unknown,
  endpoint: string,
  status: number,
  correlationId: string | null
): UserProfile {
  if (!isRecord(raw)) {
    malformed(endpoint, 'expected JSON object', status, correlationId);
  }
  if (!isNonEmptyString(raw.id) || !isNonEmptyString(raw.displayName)) {
    malformed(endpoint, 'missing required id or displayName', status, correlationId);
  }
  if (
    !isNullableString(raw.username) ||
    !isNullableString(raw.statusMessage) ||
    !isNullableString(raw.avatarAttachmentId) ||
    !isNullableString(raw.lastSeenAt)
  ) {
    malformed(endpoint, 'invalid optional profile field type', status, correlationId);
  }
  return {
    id: raw.id,
    displayName: raw.displayName,
    ...(raw.username !== undefined ? { username: raw.username } : {}),
    ...(raw.statusMessage !== undefined ? { statusMessage: raw.statusMessage } : {}),
    ...(raw.avatarAttachmentId !== undefined ? { avatarAttachmentId: raw.avatarAttachmentId } : {}),
    ...(raw.lastSeenAt !== undefined ? { lastSeenAt: raw.lastSeenAt } : {}),
  };
}

export function parseAuthTokenResponse(
  raw: unknown,
  endpoint: string,
  status: number,
  correlationId: string | null
): AuthTokenResponse {
  if (!isRecord(raw)) {
    malformed(endpoint, 'expected JSON object', status, correlationId);
  }
  if (
    !isNonEmptyString(raw.accessToken) ||
    !isNonEmptyString(raw.refreshToken) ||
    !isNonEmptyString(raw.deviceId)
  ) {
    malformed(endpoint, 'missing required token or deviceId', status, correlationId);
  }
  if (
    typeof raw.expiresInSeconds !== 'number' ||
    !Number.isInteger(raw.expiresInSeconds) ||
    raw.expiresInSeconds <= 0
  ) {
    malformed(endpoint, 'invalid expiresInSeconds', status, correlationId);
  }
  const user = parseUserProfile(raw.user, endpoint, status, correlationId);
  return {
    accessToken: raw.accessToken,
    expiresInSeconds: raw.expiresInSeconds,
    refreshToken: raw.refreshToken,
    deviceId: raw.deviceId,
    user,
  };
}

export function parseUserSettings(
  raw: unknown,
  status: number,
  correlationId: string | null
): UserSettings {
  if (!isRecord(raw)) {
    malformed('/settings', 'expected JSON object', status, correlationId);
  }

  for (const key of [
    'profilePhotoVisibility',
    'statusVisibility',
    'lastSeenVisibility',
    'phoneDiscoveryVisibility',
  ] as const) {
    const val = raw[key];
    if (
      val !== undefined &&
      (typeof val !== 'string' || !VISIBILITY_SCOPES.includes(val as VisibilityScope))
    ) {
      malformed('/settings', `invalid ${key}`, status, correlationId);
    }
  }

  if (
    raw.themePreference !== undefined &&
    (typeof raw.themePreference !== 'string' ||
      !THEME_PREFERENCES.includes(raw.themePreference as ThemePreference))
  ) {
    malformed('/settings', 'invalid themePreference', status, correlationId);
  }

  if (
    !isOptionalBoolean(raw.readReceiptsEnabled) ||
    !isOptionalBoolean(raw.messagePreviewsEnabled) ||
    !isOptionalBoolean(raw.aiAssistantOptIn)
  ) {
    malformed('/settings', 'invalid boolean setting type', status, correlationId);
  }

  return {
    ...(raw.profilePhotoVisibility !== undefined
      ? { profilePhotoVisibility: raw.profilePhotoVisibility as VisibilityScope }
      : {}),
    ...(raw.statusVisibility !== undefined
      ? { statusVisibility: raw.statusVisibility as VisibilityScope }
      : {}),
    ...(raw.lastSeenVisibility !== undefined
      ? { lastSeenVisibility: raw.lastSeenVisibility as VisibilityScope }
      : {}),
    ...(raw.phoneDiscoveryVisibility !== undefined
      ? { phoneDiscoveryVisibility: raw.phoneDiscoveryVisibility as VisibilityScope }
      : {}),
    ...(raw.readReceiptsEnabled !== undefined
      ? { readReceiptsEnabled: raw.readReceiptsEnabled }
      : {}),
    ...(raw.messagePreviewsEnabled !== undefined
      ? { messagePreviewsEnabled: raw.messagePreviewsEnabled }
      : {}),
    ...(raw.aiAssistantOptIn !== undefined ? { aiAssistantOptIn: raw.aiAssistantOptIn } : {}),
    ...(raw.themePreference !== undefined
      ? { themePreference: raw.themePreference as ThemePreference }
      : {}),
  };
}
