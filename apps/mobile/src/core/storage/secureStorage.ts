import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/** Android Keystore / expo-secure-store practical size limit (bytes). */
export const MAX_SECURE_VALUE_BYTES = 2048;

export const SECRET_SLOTS = [
  'accessToken',
  'refreshToken',
  'deviceId',
  'dbKeyHex',
  'e2eeWrapKey',
] as const;

export type SecretSlot = (typeof SECRET_SLOTS)[number];

export type SecureStorageErrorCode =
  | 'UNAVAILABLE'
  | 'KEY_INVALIDATED'
  | 'INVALID_KEY'
  | 'VALUE_TOO_LARGE'
  | 'READ_FAILED'
  | 'WRITE_FAILED'
  | 'DELETE_FAILED';

/**
 * Sanitized error thrown by `SecureSessionStore`.
 * Never includes secret values, raw Keystore payloads, or account tokens.
 */
export class SecureStorageError extends Error {
  public readonly code: SecureStorageErrorCode;

  public constructor(code: SecureStorageErrorCode, message: string) {
    super(message);
    this.name = 'SecureStorageError';
    this.code = code;
  }
}

export interface KeyValueSecretBackend {
  isAvailable(): Promise<boolean>;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

const ACCOUNT_SCOPE_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;
const SLOT_SET = new Set<string>(SECRET_SLOTS);

/**
 * Recognizes Android Keystore / platform decryption errors that indicate the
 * underlying hardware-backed key was invalidated (e.g., lockscreen reset or backup restore).
 */
export function isKeyInvalidatedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return /KeyPermanentlyInvalidated|UnrecoverableKey|BadPadding|KeyStoreException|decipher|invalidate/i.test(
    message
  );
}

/**
 * Validates and builds an account-scoped secret storage key.
 * Prevents cross-account key collisions, traversal, and arbitrary key injection.
 */
export function buildScopedSecretKey(accountScope: string, slot: SecretSlot): string {
  if (typeof accountScope !== 'string' || !ACCOUNT_SCOPE_PATTERN.test(accountScope)) {
    throw new SecureStorageError(
      'INVALID_KEY',
      'Invalid accountScope identifier for secure storage.'
    );
  }
  if (!SLOT_SET.has(slot)) {
    throw new SecureStorageError('INVALID_KEY', 'Unsupported secure storage secret slot.');
  }
  return `soulmate.acct.${accountScope}.${slot}`;
}

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const codePoint = value.codePointAt(i) ?? 0;
    if (codePoint <= 0x7f) {
      bytes += 1;
    } else if (codePoint <= 0x7ff) {
      bytes += 2;
    } else if (codePoint <= 0xffff) {
      bytes += 3;
    } else {
      bytes += 4;
      i += 1; // skip surrogate pair low unit
    }
  }
  return bytes;
}

/**
 * Default Expo Keystore / Keychain backend.
 *
 * Security model (per SM-A-015):
 * - Uses `WHEN_UNLOCKED_THIS_DEVICE_ONLY` (never migrates across device backups).
 * - Uses `requireAuthentication: false` so unlocked background workers can access
 *   compact wrapping keys without stalling; biometric App Lock (FR-051) is an
 *   explicit UI-layer lock, not forensic defense against a rooted device.
 * - Never falls back to AsyncStorage or ordinary SharedPreferences.
 */
export function createExpoSecureStoreBackend(): KeyValueSecretBackend {
  const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    requireAuthentication: false,
  };

  return {
    isAvailable: () => SecureStore.isAvailableAsync(),
    getItem: (key) => SecureStore.getItemAsync(key, options),
    setItem: (key, value) => SecureStore.setItemAsync(key, value, options),
    deleteItem: (key) => SecureStore.deleteItemAsync(key, options),
  };
}

/**
 * Narrow, fail-closed, account-scoped secure storage service (MOB-009).
 *
 * Guarantees:
 * - Zero plaintext fallback if hardware Keystore is unavailable.
 * - Strict 2 KB value ceiling preventing silent Android Keystore truncation/errors.
 * - Complete account-scoped teardown (`clearAccountSecrets`) without affecting sibling accounts.
 * - Sanitized error messages that never leak secret values or tokens.
 */
export class SecureSessionStore {
  private readonly backend: KeyValueSecretBackend;

  public constructor(backend: KeyValueSecretBackend = createExpoSecureStoreBackend()) {
    this.backend = backend;
  }

  private async ensureAvailable(): Promise<void> {
    let available = false;
    try {
      available = await this.backend.isAvailable();
    } catch {
      available = false;
    }
    if (!available) {
      throw new SecureStorageError(
        'UNAVAILABLE',
        'Platform secure storage is unavailable; refusing plaintext fallback.'
      );
    }
  }

  public async getSecret(accountScope: string, slot: SecretSlot): Promise<string | null> {
    const key = buildScopedSecretKey(accountScope, slot);
    await this.ensureAvailable();
    try {
      return await this.backend.getItem(key);
    } catch (error) {
      if (isKeyInvalidatedError(error)) {
        throw new SecureStorageError(
          'KEY_INVALIDATED',
          `Secure storage key was invalidated for slot "${slot}".`
        );
      }
      throw new SecureStorageError(
        'READ_FAILED',
        `Failed to read secret from platform secure storage for slot "${slot}".`
      );
    }
  }

  public async setSecret(accountScope: string, slot: SecretSlot, value: string): Promise<void> {
    const key = buildScopedSecretKey(accountScope, slot);
    if (typeof value !== 'string' || value.length === 0) {
      throw new SecureStorageError(
        'WRITE_FAILED',
        `Secret value for slot "${slot}" must be a non-empty string.`
      );
    }
    if (utf8ByteLength(value) > MAX_SECURE_VALUE_BYTES) {
      throw new SecureStorageError(
        'VALUE_TOO_LARGE',
        `Secret value for slot "${slot}" exceeds ${MAX_SECURE_VALUE_BYTES} bytes.`
      );
    }
    await this.ensureAvailable();
    try {
      await this.backend.setItem(key, value);
    } catch (error) {
      if (isKeyInvalidatedError(error)) {
        throw new SecureStorageError(
          'KEY_INVALIDATED',
          `Secure storage key was invalidated while writing slot "${slot}".`
        );
      }
      throw new SecureStorageError(
        'WRITE_FAILED',
        `Failed to persist secret to platform secure storage for slot "${slot}".`
      );
    }
  }

  public async deleteSecret(accountScope: string, slot: SecretSlot): Promise<void> {
    const key = buildScopedSecretKey(accountScope, slot);
    await this.ensureAvailable();
    try {
      await this.backend.deleteItem(key);
    } catch {
      throw new SecureStorageError(
        'DELETE_FAILED',
        `Failed to delete secret from platform secure storage for slot "${slot}".`
      );
    }
  }

  /**
   * Removes every known secret slot belonging to `accountScope` without touching
   * any other account's scoped entries.
   */
  public async clearAccountSecrets(accountScope: string): Promise<void> {
    // Validate scope eagerly before any backend call.
    buildScopedSecretKey(accountScope, 'accessToken');
    await this.ensureAvailable();
    for (const slot of SECRET_SLOTS) {
      await this.deleteSecret(accountScope, slot);
    }
  }
}

/**
 * Generates a cryptographically secure 256-bit (64-char lowercase hex) key for
 * SQLCipher database encryption or key wrapping. Never uses Math.random().
 */
export async function generateDatabaseKeyHex(
  getRandomBytes: (byteCount: number) => Promise<Uint8Array> = Crypto.getRandomBytesAsync
): Promise<string> {
  const bytes = await getRandomBytes(32);
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) {
    throw new SecureStorageError(
      'WRITE_FAILED',
      'CSPRNG returned unexpected entropy length for database key generation.'
    );
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
