/**
 * Exact TypeScript DTOs matching versioned `contracts/openapi/soulmate-v1.yaml`.
 * Do NOT invent endpoints or relax required fields here; coordinate contract changes via J1 PRs.
 */

export type ClientPlatform = 'ANDROID' | 'IOS' | 'WEB';
export type VisibilityScope = 'EVERYONE' | 'CONTACTS' | 'NOBODY';
export type ThemePreference = 'SYSTEM' | 'LIGHT' | 'DARK';

export interface ErrorResponse {
  readonly code: string;
  readonly message: string;
  readonly correlationId: string;
  readonly timestamp: string;
  readonly details?: readonly string[];
}

export interface OtpRequest {
  readonly phoneE164: string;
}

export interface OtpRequestResponse {
  readonly status: string;
  readonly retryAfterSeconds: number;
}

export interface OtpVerifyRequest {
  readonly phoneE164: string;
  readonly otp: string;
  readonly deviceId?: string;
  readonly deviceName: string;
  readonly platform: ClientPlatform;
  readonly osVersion?: string;
}

export interface RefreshTokenRequest {
  readonly refreshToken: string;
  readonly deviceId: string;
}

export interface UserProfile {
  readonly id: string;
  readonly username?: string | null;
  readonly displayName: string;
  readonly statusMessage?: string | null;
  readonly avatarAttachmentId?: string | null;
  readonly lastSeenAt?: string | null;
}

export interface AuthTokenResponse {
  readonly accessToken: string;
  readonly expiresInSeconds: number;
  readonly refreshToken: string;
  readonly deviceId: string;
  readonly user: UserProfile;
}

export interface UpdateProfileRequest {
  readonly displayName?: string;
  readonly username?: string;
  readonly statusMessage?: string;
  readonly avatarAttachmentId?: string | null;
}

export interface UserSettings {
  readonly profilePhotoVisibility?: VisibilityScope;
  readonly statusVisibility?: VisibilityScope;
  readonly lastSeenVisibility?: VisibilityScope;
  readonly phoneDiscoveryVisibility?: VisibilityScope;
  readonly readReceiptsEnabled?: boolean;
  readonly messagePreviewsEnabled?: boolean;
  readonly aiAssistantOptIn?: boolean;
  readonly themePreference?: ThemePreference;
}
