import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  loadMobileConfig,
  requireBackendEndpoints,
} from './envValidation.ts';

test('SEC-ENV-01: Valid authoritative development variant is accepted', () => {
  const cfg = loadMobileConfig('development', {});
  assert.equal(cfg.appVariant, 'development');
  assert.equal(cfg.isProduction, false);
});

test('SEC-ENV-02: Valid authoritative production variant is accepted', () => {
  const cfg = loadMobileConfig('production', {});
  assert.equal(cfg.appVariant, 'production');
  assert.equal(cfg.isProduction, true);
});

test('SEC-ENV-03: Missing authoritative variant is rejected (fail-closed)', () => {
  assert.throws(
    () => loadMobileConfig(undefined, {}),
    /Missing or non-string authoritative appVariant/
  );
  assert.throws(() => loadMobileConfig('', {}), /Invalid authoritative appVariant/);
});

test('SEC-ENV-04: Invalid authoritative variant is rejected', () => {
  assert.throws(
    () => loadMobileConfig('staging', {}),
    /Invalid authoritative appVariant/
  );
});

test('SEC-ENV-05: Production authoritative variant with development runtime override cannot enable HTTP or WS', () => {
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_APP_VARIANT: 'development',
        EXPO_PUBLIC_API_BASE_URL: 'http://api.soulmate.example/api/v1',
      }),
    /must use one of \[https:\]/
  );
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_APP_VARIANT: 'development',
        EXPO_PUBLIC_WS_URL: 'ws://api.soulmate.example/ws',
      }),
    /must use one of \[wss:\]/
  );
});

test('SEC-ENV-06: Production authoritative variant without EXPO_PUBLIC_APP_VARIANT cannot enable HTTP or WS', () => {
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_API_BASE_URL: 'http://api.soulmate.example/api/v1',
      }),
    /must use one of \[https:\]/
  );
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_WS_URL: 'ws://api.soulmate.example/ws',
      }),
    /must use one of \[wss:\]/
  );
});

test('SEC-ENV-07: Production HTTP API endpoint is rejected', () => {
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_API_BASE_URL: 'http://api.soulmate.example/api/v1',
      }),
    /must use one of \[https:\]/
  );
});

test('SEC-ENV-08: Production WS endpoint is rejected', () => {
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_WS_URL: 'ws://api.soulmate.example/ws',
      }),
    /must use one of \[wss:\]/
  );
});

test('SEC-ENV-09: Valid production HTTPS API endpoint is accepted', () => {
  const cfg = loadMobileConfig('production', {
    EXPO_PUBLIC_API_BASE_URL: 'https://api.soulmate.example/api/v1',
  });
  assert.equal(cfg.apiBaseUrl, 'https://api.soulmate.example/api/v1');
});

test('SEC-ENV-10: Valid production WSS endpoint is accepted', () => {
  const cfg = loadMobileConfig('production', {
    EXPO_PUBLIC_WS_URL: 'wss://api.soulmate.example/ws',
  });
  assert.equal(cfg.wsUrl, 'wss://api.soulmate.example/ws');
});

test('SEC-ENV-11: Malformed URL is rejected', () => {
  assert.throws(
    () =>
      loadMobileConfig('development', {
        EXPO_PUBLIC_API_BASE_URL: 'not-a-valid-url',
      }),
    /must be a valid URL/
  );
});

test('SEC-ENV-12: Unsupported URL protocol is rejected', () => {
  assert.throws(
    () =>
      loadMobileConfig('development', {
        EXPO_PUBLIC_API_BASE_URL: 'ftp://api.soulmate.example/api/v1',
      }),
    /must use one of \[http:, https:\]/
  );
  assert.throws(
    () =>
      loadMobileConfig('development', {
        EXPO_PUBLIC_WS_URL: 'javascript:alert(1)',
      }),
    /must use one of \[ws:, wss:\]/
  );
});

test('SEC-ENV-13: URL containing embedded credentials is rejected without leaking credentials', () => {
  assert.throws(
    () =>
      loadMobileConfig('production', {
        EXPO_PUBLIC_API_BASE_URL: 'https://alice:supersecret@api.soulmate.example/api/v1',
      }),
    (err) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /embedded URL credentials/);
      assert.ok(!err.message.includes('supersecret'));
      assert.ok(!err.message.includes('alice'));
      return true;
    }
  );
});

test('SEC-ENV-14: Missing optional endpoints are handled without breaking welcome screen', () => {
  const cfg = loadMobileConfig('production', {
    EXPO_PUBLIC_API_BASE_URL: '   ',
    EXPO_PUBLIC_WS_URL: '',
  });
  assert.equal(cfg.apiBaseUrl, null);
  assert.equal(cfg.wsUrl, null);
});

test('SEC-ENV-15: requireBackendEndpoints() rejects missing required endpoints', () => {
  const cfg = loadMobileConfig('development', {});
  assert.throws(
    () => requireBackendEndpoints(cfg),
    /Backend endpoints are not configured/
  );
});

test('SEC-ENV-16: Documented development HTTP and WS endpoints remain usable', () => {
  const cfg = loadMobileConfig('development', {
    EXPO_PUBLIC_API_BASE_URL: 'http://10.0.2.2:8080/api/v1',
    EXPO_PUBLIC_WS_URL: 'ws://10.0.2.2:8080/ws',
  });
  const endpoints = requireBackendEndpoints(cfg);
  assert.equal(endpoints.apiBaseUrl, 'http://10.0.2.2:8080/api/v1');
  assert.equal(endpoints.wsUrl, 'ws://10.0.2.2:8080/ws');
});

test('SEC-ENV-17: Invalid build-time APP_VARIANT fails explicitly via Expo config', () => {
  const mobileRoot = path.resolve(import.meta.dirname, '../../..');
  const expoCli = path.join(mobileRoot, 'node_modules', 'expo', 'bin', 'cli');
  assert.throws(
    () =>
      execFileSync(process.execPath, [expoCli, 'config', '--type', 'public', '--json'], {
        cwd: mobileRoot,
        env: {
          ...process.env,
          APP_VARIANT: 'invalid_variant',
          EXPO_NO_TELEMETRY: '1',
        },
        stdio: 'pipe',
      }),
    (err) => {
      assert.notEqual(err.status, 0);
      const output = `${err.stderr?.toString('utf8') ?? ''}${err.stdout?.toString('utf8') ?? ''}`;
      assert.match(output, /Invalid APP_VARIANT "invalid_variant"/);
      return true;
    }
  );
});

test('SEC-ENV-18: Runtime env.ts loader wiring binds Constants.expoConfig.extra.appVariant with no EXPO_PUBLIC_APP_VARIANT read', () => {
  const envSourcePath = path.resolve(import.meta.dirname, 'env.ts');
  const envSource = fs.readFileSync(envSourcePath, 'utf8');

  // Verify env.ts imports expo-constants and reads extra.appVariant, never EXPO_PUBLIC_APP_VARIANT
  assert.match(envSource, /import Constants from 'expo-constants';/);
  assert.match(envSource, /constantsObj\.expoConfig\?\.extra\?\.appVariant/);
  assert.match(envSource, /loadMobileConfigFromConstants\(\s*Constants,\s*process\.env\s*\)/);
  assert.ok(!envSource.includes('EXPO_PUBLIC_APP_VARIANT'));

  // Execute actual generated public Expo config for production and verify wiring enforces HTTPS/WSS
  const mobileRoot = path.resolve(import.meta.dirname, '../../..');
  const expoCli = path.join(mobileRoot, 'node_modules', 'expo', 'bin', 'cli');
  const prodJson = execFileSync(process.execPath, [expoCli, 'config', '--type', 'public', '--json'], {
    cwd: mobileRoot,
    env: { ...process.env, APP_VARIANT: 'production', EXPO_NO_TELEMETRY: '1' },
    encoding: 'utf8',
  });
  const prodExpoConfig = JSON.parse(prodJson);
  assert.equal(prodExpoConfig.extra?.appVariant, 'production');
  assert.throws(
    () =>
      loadMobileConfig(prodExpoConfig.extra?.appVariant, {
        EXPO_PUBLIC_APP_VARIANT: 'development',
        EXPO_PUBLIC_API_BASE_URL: 'http://api.soulmate.example/api/v1',
      }),
    /must use one of \[https:\]/
  );
});
