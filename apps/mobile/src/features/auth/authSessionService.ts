import type {
  AuthTokenResponse,
  ClientPlatform,
  OtpRequestResponse,
  SoulMateApiClient,
  UserProfile,
} from '../../core/api';
import { SecureStorageError, type SecureSessionStore } from '../../core/storage';
import type { PhoneOtpProvider } from './PhoneOtpScreen';

export type AuthSessionStatus = 'UNAUTHENTICATED' | 'AUTHENTICATED' | 'EXPIRED';

export interface ActiveAuthSession {
  readonly accountScope: string;
  readonly user: UserProfile;
  readonly deviceId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAtMs: number;
}

export interface AuthSessionRestoreResult {
  readonly status: AuthSessionStatus;
  readonly accountScope: string | null;
  readonly deviceId: string | null;
  readonly hasRefreshToken: boolean;
}

export interface AuthSessionServiceOptions {
  readonly apiClient: Pick<SoulMateApiClient, 'requestOtp' | 'verifyOtp'>;
  readonly secureStore: SecureSessionStore;
  readonly deviceName: string;
  readonly platform?: ClientPlatform;
  readonly osVersion?: string;
  readonly nowMs?: () => number;
}

const ACCOUNT_SCOPE_SAFE = /[^A-Za-z0-9_-]/g;

/**
 * Derives a deterministic, Keystore-safe account scope from a backend user ID.
 * Validates the final identifier fits `SecureSessionStore`'s `[A-Za-z0-9_-]{4,64}` rule.
 */
export function deriveAccountScope(userId: string): string {
  const sanitized = userId.replace(ACCOUNT_SCOPE_SAFE, '').slice(0, 64);
  if (sanitized.length < 4) {
    throw new Error('Unable to derive a valid account scope from user identifier.');
  }
  return sanitized;
}

/**
 * Authentication integration coordinator (MOB-011).
 *
 * Bridges:
 * - `SoulMateApiClient` (`MOB-008`, fail-closed OpenAPI v1 validation)
 * - `SecureSessionStore` (`MOB-009`, Keystore-backed account-scoped persistence)
 * - `PhoneOtpScreen` (`MOB-010`, via `PhoneOtpProvider`)
 *
 * Security guarantees:
 * - Zero token, OTP, or phone logging.
 * - Rolls back written Keystore slots if any slot write fails during sign-in (no half-persisted session).
 * - Fails closed on missing/invalid Keystore state or key invalidation.
 * - Keeps active access/refresh tokens in memory only while authenticated; callers gate navigation
 *   strictly on `getActiveSession() !== null`.
 * - Refresh rotation coordinator is intentionally scoped to `MOB-012`.
 */
export class AuthSessionService {
  private readonly apiClient: Pick<SoulMateApiClient, 'requestOtp' | 'verifyOtp'>;
  private readonly secureStore: SecureSessionStore;
  private readonly deviceName: string;
  private readonly platform: ClientPlatform;
  private readonly osVersion?: string;
  private readonly nowMs: () => number;

  private activeSession: ActiveAuthSession | null = null;

  public constructor(options: AuthSessionServiceOptions) {
    this.apiClient = options.apiClient;
    this.secureStore = options.secureStore;
    this.deviceName = options.deviceName.trim().slice(0, 64) || 'Android Device';
    this.platform = options.platform ?? 'ANDROID';
    this.osVersion = options.osVersion;
    this.nowMs = options.nowMs ?? (() => Date.now());
  }

  public getActiveSession(): ActiveAuthSession | null {
    if (!this.activeSession) {
      return null;
    }
    if (this.nowMs() >= this.activeSession.expiresAtMs) {
      return null;
    }
    return this.activeSession;
  }

  public isSessionExpired(): boolean {
    return this.activeSession !== null && this.nowMs() >= this.activeSession.expiresAtMs;
  }

  public getAccessToken(): string | null {
    return this.getActiveSession()?.accessToken ?? null;
  }

  public async requestOtp(phoneE164: string): Promise<OtpRequestResponse> {
    return this.apiClient.requestOtp({ phoneE164 });
  }

  public async verifyOtp(phoneE164: string, otp: string): Promise<ActiveAuthSession> {
    const authResponse: AuthTokenResponse = await this.apiClient.verifyOtp({
      phoneE164,
      otp,
      deviceName: this.deviceName,
      platform: this.platform,
      ...(this.osVersion ? { osVersion: this.osVersion } : {}),
    });

    const accountScope = deriveAccountScope(authResponse.user.id);
    const expiresAtMs = this.nowMs() + authResponse.expiresInSeconds * 1000;

    try {
      await this.secureStore.setSecret(accountScope, 'accessToken', authResponse.accessToken);
      await this.secureStore.setSecret(accountScope, 'refreshToken', authResponse.refreshToken);
      await this.secureStore.setSecret(accountScope, 'deviceId', authResponse.deviceId);
    } catch (error) {
      // Best-effort rollback so a partial Keystore write never leaves orphaned tokens behind.
      try {
        await this.secureStore.clearAccountSecrets(accountScope);
      } catch {
        // Preserve original storage error without masking it.
      }
      this.activeSession = null;
      throw error;
    }

    const session: ActiveAuthSession = {
      accountScope,
      user: authResponse.user,
      deviceId: authResponse.deviceId,
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
      expiresAtMs,
    };
    this.activeSession = session;
    return session;
  }

  /**
   * Adapts this service to `PhoneOtpScreen`'s injectable `PhoneOtpProvider`.
   */
  public asPhoneOtpProvider(): PhoneOtpProvider {
    return {
      requestOtp: (phoneE164) => this.requestOtp(phoneE164),
      verifyOtp: async (phoneE164, otp) => {
        await this.verifyOtp(phoneE164, otp);
      },
    };
  }

  /**
   * Checks persisted Keystore secrets for an account on app restart without inventing user state.
   * On `KEY_INVALIDATED` or incomplete slots, clears affected secrets and returns `UNAUTHENTICATED`.
   */
  public async inspectPersistedSession(accountScope: string): Promise<AuthSessionRestoreResult> {
    try {
      const [accessToken, refreshToken, deviceId] = await Promise.all([
        this.secureStore.getSecret(accountScope, 'accessToken'),
        this.secureStore.getSecret(accountScope, 'refreshToken'),
        this.secureStore.getSecret(accountScope, 'deviceId'),
      ]);

      if (!accessToken || !refreshToken || !deviceId) {
        if (accessToken || refreshToken || deviceId) {
          await this.safeClear(accountScope);
        }
        return {
          status: 'UNAUTHENTICATED',
          accountScope: null,
          deviceId: null,
          hasRefreshToken: false,
        };
      }

      return {
        status: 'AUTHENTICATED',
        accountScope,
        deviceId,
        hasRefreshToken: true,
      };
    } catch (error) {
      if (error instanceof SecureStorageError && error.code === 'KEY_INVALIDATED') {
        await this.safeClear(accountScope);
      }
      this.activeSession = null;
      return {
        status: 'UNAUTHENTICATED',
        accountScope: null,
        deviceId: null,
        hasRefreshToken: false,
      };
    }
  }

  public async clearSession(accountScope?: string): Promise<void> {
    const scope = accountScope ?? this.activeSession?.accountScope ?? null;
    this.activeSession = null;
    if (scope) {
      await this.secureStore.clearAccountSecrets(scope);
    }
  }

  private async safeClear(accountScope: string): Promise<void> {
    try {
      await this.secureStore.clearAccountSecrets(accountScope);
    } catch {
      // Ignore cleanup errors during fail-closed recovery.
    }
  }
}
