export {
  buildScopedSecretKey,
  createExpoSecureStoreBackend,
  generateDatabaseKeyHex,
  isKeyInvalidatedError,
  MAX_SECURE_VALUE_BYTES,
  SECRET_SLOTS,
  type KeyValueSecretBackend,
  type SecretSlot,
  SecureSessionStore,
  SecureStorageError,
  type SecureStorageErrorCode,
} from './secureStorage';
