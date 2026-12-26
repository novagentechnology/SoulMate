import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const {
  applySoulMateSecurityManifestAttributes,
  writeSoulMateAndroidSecurityResources,
  RELEASE_NETWORK_SECURITY_CONFIG_XML,
  DEBUG_NETWORK_SECURITY_CONFIG_XML,
  FULL_BACKUP_RULES_XML,
  DATA_EXTRACTION_RULES_XML,
} = require('./withSoulMateAndroidSecurity.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, '..');
const buildScriptPath = path.join(mobileRoot, 'scripts', 'android-build.mjs');

test('SEC-AND-01: sets required Android backup, extraction, cleartext, and network security attributes', () => {
  const manifest = { manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } };
  const result = applySoulMateSecurityManifestAttributes(manifest);
  const attrs = result.manifest.application[0].$;

  assert.equal(attrs['android:allowBackup'], 'false');
  assert.equal(attrs['android:fullBackupContent'], '@xml/soulmate_backup_rules');
  assert.equal(attrs['android:dataExtractionRules'], '@xml/soulmate_data_extraction_rules');
  assert.equal(attrs['android:usesCleartextTraffic'], 'false');
  assert.equal(attrs['android:networkSecurityConfig'], '@xml/network_security_config');
});

test('SEC-AND-02: negative insecure manifest defaults are forcibly hardened', () => {
  const insecureManifest = {
    manifest: {
      application: [
        {
          $: {
            'android:allowBackup': 'true',
            'android:usesCleartextTraffic': 'true',
            'android:networkSecurityConfig': '@xml/insecure_config',
          },
        },
      ],
    },
  };

  const result = applySoulMateSecurityManifestAttributes(insecureManifest);
  const attrs = result.manifest.application[0].$;

  assert.equal(attrs['android:allowBackup'], 'false');
  assert.equal(attrs['android:usesCleartextTraffic'], 'false');
  assert.equal(attrs['android:networkSecurityConfig'], '@xml/network_security_config');
});

test('SEC-AND-03: fails closed when AndroidManifest.xml is missing <application>', () => {
  assert.throws(
    () => applySoulMateSecurityManifestAttributes({ manifest: {} }),
    /expected a <manifest><application>/
  );
  assert.throws(
    () => applySoulMateSecurityManifestAttributes({ manifest: { application: [] } }),
    /expected a <manifest><application>/
  );
});

test('SEC-AND-04: XML resource generation is idempotent across repeated runs', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'soulmate-android-sec-'));
  try {
    writeSoulMateAndroidSecurityResources(tempRoot);
    const firstSnapshot = {
      releaseNet: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'),
        'utf8'
      ),
      debugNet: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'debug', 'res', 'xml', 'network_security_config.xml'),
        'utf8'
      ),
      backup: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'main', 'res', 'xml', 'soulmate_backup_rules.xml'),
        'utf8'
      ),
      extraction: fs.readFileSync(
        path.join(
          tempRoot,
          'app',
          'src',
          'main',
          'res',
          'xml',
          'soulmate_data_extraction_rules.xml'
        ),
        'utf8'
      ),
    };

    writeSoulMateAndroidSecurityResources(tempRoot);
    const secondSnapshot = {
      releaseNet: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'),
        'utf8'
      ),
      debugNet: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'debug', 'res', 'xml', 'network_security_config.xml'),
        'utf8'
      ),
      backup: fs.readFileSync(
        path.join(tempRoot, 'app', 'src', 'main', 'res', 'xml', 'soulmate_backup_rules.xml'),
        'utf8'
      ),
      extraction: fs.readFileSync(
        path.join(
          tempRoot,
          'app',
          'src',
          'main',
          'res',
          'xml',
          'soulmate_data_extraction_rules.xml'
        ),
        'utf8'
      ),
    };

    assert.deepEqual(secondSnapshot, firstSnapshot);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('SEC-AND-05: release network_security_config denies cleartext and trusts system CAs only', () => {
  assert.match(RELEASE_NETWORK_SECURITY_CONFIG_XML, /cleartextTrafficPermitted="false"/);
  assert.match(RELEASE_NETWORK_SECURITY_CONFIG_XML, /<certificates src="system" \/>/);
  assert.doesNotMatch(RELEASE_NETWORK_SECURITY_CONFIG_XML, /cleartextTrafficPermitted="true"/);
  assert.doesNotMatch(RELEASE_NETWORK_SECURITY_CONFIG_XML, /src="user"/);
  assert.doesNotMatch(RELEASE_NETWORK_SECURITY_CONFIG_XML, /<debug-overrides>/);
  assert.doesNotMatch(RELEASE_NETWORK_SECURITY_CONFIG_XML, /<domain-config/);
});

test('SEC-AND-06: debug network_security_config restricts cleartext to local dev hosts only', () => {
  assert.match(
    DEBUG_NETWORK_SECURITY_CONFIG_XML,
    /<base-config cleartextTrafficPermitted="false">/
  );
  assert.match(
    DEBUG_NETWORK_SECURITY_CONFIG_XML,
    /<domain includeSubdomains="false">localhost<\/domain>/
  );
  assert.match(
    DEBUG_NETWORK_SECURITY_CONFIG_XML,
    /<domain includeSubdomains="false">127\.0\.0\.1<\/domain>/
  );
  assert.match(
    DEBUG_NETWORK_SECURITY_CONFIG_XML,
    /<domain includeSubdomains="false">10\.0\.2\.2<\/domain>/
  );
  assert.match(
    DEBUG_NETWORK_SECURITY_CONFIG_XML,
    /<domain includeSubdomains="false">10\.0\.3\.2<\/domain>/
  );
  assert.match(DEBUG_NETWORK_SECURITY_CONFIG_XML, /<debug-overrides>/);
});

test('SEC-AND-07: backup and data extraction rules exclude all sensitive Android domains', () => {
  for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) {
    const pattern = new RegExp(`<exclude domain="${domain}" path="\\." />`);
    assert.match(FULL_BACKUP_RULES_XML, pattern);
    assert.match(DATA_EXTRACTION_RULES_XML, pattern);
  }
  assert.match(
    DATA_EXTRACTION_RULES_XML,
    /<cloud-backup disableIfNoEncryptionCapabilities="true">/
  );
  assert.match(DATA_EXTRACTION_RULES_XML, /<device-transfer>/);
});

test('SEC-AND-08: portable Gradle wrapper script enforces low-memory profiles and rejects invalid inputs', () => {
  const deviceOut = JSON.parse(
    execFileSync(process.execPath, [buildScriptPath, '--profile=device', '--dry-run'], {
      encoding: 'utf8',
    })
  );
  assert.equal(deviceOut.profile, 'device');
  assert.ok(deviceOut.args.includes('-PreactNativeArchitectures=arm64-v8a'));
  assert.ok(deviceOut.args.includes('--max-workers=2'));
  assert.ok(deviceOut.args.includes('--no-daemon'));

  const emulatorOut = JSON.parse(
    execFileSync(process.execPath, [buildScriptPath, '--profile=emulator', '--dry-run'], {
      encoding: 'utf8',
    })
  );
  assert.ok(emulatorOut.args.includes('-PreactNativeArchitectures=x86_64'));

  const universalOut = JSON.parse(
    execFileSync(process.execPath, [buildScriptPath, '--profile=universal', '--dry-run'], {
      encoding: 'utf8',
    })
  );
  assert.equal(
    universalOut.args.some((arg) => arg.startsWith('-PreactNativeArchitectures=')),
    false
  );

  assert.throws(() => {
    execFileSync(process.execPath, [buildScriptPath, '--profile=invalid', '--dry-run'], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  });

  assert.throws(() => {
    execFileSync(process.execPath, [buildScriptPath, '--task=assembleDebug;rm', '--dry-run'], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  });
});
