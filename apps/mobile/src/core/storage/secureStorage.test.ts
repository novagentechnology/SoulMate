import {
  buildScopedSecretKey,
  generateDatabaseKeyHex,
  isKeyInvalidatedError,
  type KeyValueSecretBackend,
  MAX_SECURE_VALUE_BYTES,
  type SecretSlot,
  SecureSessionStore,
  SecureStorageError,
} from './secureStorage';

function createMemoryBackend(
  backingMap: Map<string, string>,
  overrides: Partial<KeyValueSecretBackend> = {}
): KeyValueSecretBackend {
  return {
    isAvailable: async () => true,
    getItem: async (key) => backingMap.get(key) ?? null,
    setItem: async (key, value) => {
      backingMap.set(key, value);
    },
    deleteItem: async (key) => {
      backingMap.delete(key);
    },
    ...overrides,
  };
}

describe('SecureSessionStore (MOB-009)', () => {
  it('supports store/read/delete and survives simulated process restart', async () => {
    const persistent = new Map<string, string>();
    const storeBeforeKill = new SecureSessionStore(createMemoryBackend(persistent));

    await storeBeforeKill.setSecret('acct_alpha1', 'accessToken', 'test-token-value');
    expect(await storeBeforeKill.getSecret('acct_alpha1', 'accessToken')).toBe('test-token-value');

    // Simulate process restart with a fresh SecureSessionStore instance over same Keystore map.
    const storeAfterRestart = new SecureSessionStore(createMemoryBackend(persistent));
    expect(await storeAfterRestart.getSecret('acct_alpha1', 'accessToken')).toBe(
      'test-token-value'
    );

    await storeAfterRestart.deleteSecret('acct_alpha1', 'accessToken');
    expect(await storeAfterRestart.getSecret('acct_alpha1', 'accessToken')).toBeNull();
  });

  it('isolates account scopes so clearing account A never removes account B secrets', async () => {
    const persistent = new Map<string, string>();
    const store = new SecureSessionStore(createMemoryBackend(persistent));

    await store.setSecret('acct_alpha1', 'accessToken', 'alpha-access');
    await store.setSecret('acct_alpha1', 'dbKeyHex', 'a'.repeat(64));
    await store.setSecret('acct_bravo2', 'accessToken', 'bravo-access');
    await store.setSecret('acct_bravo2', 'refreshToken', 'bravo-refresh');

    await store.clearAccountSecrets('acct_alpha1');

    expect(await store.getSecret('acct_alpha1', 'accessToken')).toBeNull();
    expect(await store.getSecret('acct_alpha1', 'dbKeyHex')).toBeNull();
    expect(await store.getSecret('acct_bravo2', 'accessToken')).toBe('bravo-access');
    expect(await store.getSecret('acct_bravo2', 'refreshToken')).toBe('bravo-refresh');
  });

  it('rejects unavailable Keystore strictly without plaintext fallback', async () => {
    const backing = new Map<string, string>();
    const store = new SecureSessionStore(
      createMemoryBackend(backing, { isAvailable: async () => false })
    );

    await expect(store.setSecret('acct_alpha1', 'accessToken', 'secret-val')).rejects.toMatchObject(
      {
        code: 'UNAVAILABLE',
      }
    );
    await expect(store.getSecret('acct_alpha1', 'accessToken')).rejects.toMatchObject({
      code: 'UNAVAILABLE',
    });
    expect(backing.size).toBe(0);
  });

  it('classifies Android Keystore invalidation cleanly without leaking secret values', async () => {
    expect(
      isKeyInvalidatedError(
        new Error('android.security.keystore.KeyPermanentlyInvalidatedException')
      )
    ).toBe(true);
    expect(isKeyInvalidatedError(new Error('javax.crypto.BadPaddingException'))).toBe(true);
    expect(isKeyInvalidatedError(new Error('ordinary I/O error'))).toBe(false);

    const store = new SecureSessionStore(
      createMemoryBackend(new Map(), {
        getItem: async () => {
          throw new Error('KeyPermanentlyInvalidatedException: top-secret-payload');
        },
        setItem: async () => {
          throw new Error('UnrecoverableKeyException: do-not-leak-me');
        },
      })
    );

    let readErr: unknown;
    try {
      await store.getSecret('acct_alpha1', 'accessToken');
    } catch (err) {
      readErr = err;
    }
    expect(readErr).toBeInstanceOf(SecureStorageError);
    expect((readErr as SecureStorageError).code).toBe('KEY_INVALIDATED');
    expect((readErr as SecureStorageError).message).not.toContain('top-secret-payload');

    let writeErr: unknown;
    try {
      await store.setSecret('acct_alpha1', 'refreshToken', 'super-secret-refresh');
    } catch (err) {
      writeErr = err;
    }
    expect(writeErr).toBeInstanceOf(SecureStorageError);
    expect((writeErr as SecureStorageError).code).toBe('KEY_INVALIDATED');
    expect((writeErr as SecureStorageError).message).not.toContain('super-secret-refresh');
    expect((writeErr as SecureStorageError).message).not.toContain('do-not-leak-me');
  });

  it('rejects oversized (> 2 KB), empty, invalid slot, and invalid accountScope inputs', async () => {
    const store = new SecureSessionStore(createMemoryBackend(new Map()));

    await expect(
      store.setSecret('acct_alpha1', 'accessToken', 'x'.repeat(MAX_SECURE_VALUE_BYTES + 1))
    ).rejects.toMatchObject({ code: 'VALUE_TOO_LARGE' });

    await expect(store.setSecret('acct_alpha1', 'accessToken', '')).rejects.toMatchObject({
      code: 'WRITE_FAILED',
    });

    expect(() => buildScopedSecretKey('../escape', 'accessToken')).toThrow(SecureStorageError);
    expect(() => buildScopedSecretKey('ab', 'accessToken')).toThrow(SecureStorageError);
    expect(() => buildScopedSecretKey('acct_alpha1', 'arbitrarySlot' as SecretSlot)).toThrow(
      SecureStorageError
    );
  });

  it('generates 256-bit (64-char hex) CSPRNG database keys and rejects bad entropy length', async () => {
    const fixed = new Uint8Array(32).fill(0xab);
    const keyHex = await generateDatabaseKeyHex(async () => fixed);
    expect(keyHex).toBe('ab'.repeat(32));
    expect(keyHex).toHaveLength(64);

    await expect(generateDatabaseKeyHex(async () => new Uint8Array(16))).rejects.toMatchObject({
      code: 'WRITE_FAILED',
    });
  });
});
