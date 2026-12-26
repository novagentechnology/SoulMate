'use strict';

const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const RELEASE_NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- SoulMate release policy: deny all cleartext traffic and trust system CAs only. -->
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;

const DEBUG_NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- SoulMate debug policy: deny general cleartext; allow loopback/emulator hosts for Metro and local API dev only. -->
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">10.0.2.2</domain>
    <domain includeSubdomains="false">10.0.3.2</domain>
  </domain-config>
  <debug-overrides>
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
    </trust-anchors>
  </debug-overrides>
</network-security-config>
`;

const FULL_BACKUP_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <!-- SoulMate legacy Android (< 12) backup policy: exclude all app data from cloud/auto backup. -->
  <exclude domain="root" path="." />
  <exclude domain="file" path="." />
  <exclude domain="database" path="." />
  <exclude domain="sharedpref" path="." />
  <exclude domain="external" path="." />
</full-backup-content>
`;

const DATA_EXTRACTION_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <!-- SoulMate Android 12+ (API 31+) extraction policy: exclude all app data from cloud backup and device transfer. -->
  <cloud-backup disableIfNoEncryptionCapabilities="true">
    <exclude domain="root" path="." />
    <exclude domain="file" path="." />
    <exclude domain="database" path="." />
    <exclude domain="sharedpref" path="." />
    <exclude domain="external" path="." />
  </cloud-backup>
  <device-transfer>
    <exclude domain="root" path="." />
    <exclude domain="file" path="." />
    <exclude domain="database" path="." />
    <exclude domain="sharedpref" path="." />
    <exclude domain="external" path="." />
  </device-transfer>
</data-extraction-rules>
`;

/**
 * Pure, testable manifest transformer enforcing SoulMate Android security attributes.
 * Throws if an invalid or missing `<application>` element is encountered (fail closed).
 */
function applySoulMateSecurityManifestAttributes(androidManifest) {
  const applications = androidManifest?.manifest?.application;
  if (!Array.isArray(applications) || applications.length === 0) {
    throw new Error(
      'SoulMate Android security plugin expected a <manifest><application> element in AndroidManifest.xml.'
    );
  }

  const mainApplication = applications[0];
  if (!mainApplication.$) {
    mainApplication.$ = {};
  }

  mainApplication.$['android:allowBackup'] = 'false';
  mainApplication.$['android:fullBackupContent'] = '@xml/soulmate_backup_rules';
  mainApplication.$['android:dataExtractionRules'] = '@xml/soulmate_data_extraction_rules';
  mainApplication.$['android:usesCleartextTraffic'] = 'false';
  mainApplication.$['android:networkSecurityConfig'] = '@xml/network_security_config';

  return androidManifest;
}

/**
 * Writes an XML file idempotently, creating parent directories as needed.
 */
function writeXmlFileIdempotent(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (fs.existsSync(filePath)) {
    const existing = fs.readFileSync(filePath, 'utf8');
    if (existing === content) {
      return;
    }
  }
  fs.writeFileSync(filePath, content, 'utf8');
}

/**
 * Generates all SoulMate Android security XML resources under the CNG `android/` tree.
 */
function writeSoulMateAndroidSecurityResources(androidProjectRoot) {
  const mainXmlDir = path.join(androidProjectRoot, 'app', 'src', 'main', 'res', 'xml');
  const debugXmlDir = path.join(androidProjectRoot, 'app', 'src', 'debug', 'res', 'xml');

  writeXmlFileIdempotent(
    path.join(mainXmlDir, 'network_security_config.xml'),
    RELEASE_NETWORK_SECURITY_CONFIG_XML
  );
  writeXmlFileIdempotent(
    path.join(mainXmlDir, 'soulmate_backup_rules.xml'),
    FULL_BACKUP_RULES_XML
  );
  writeXmlFileIdempotent(
    path.join(mainXmlDir, 'soulmate_data_extraction_rules.xml'),
    DATA_EXTRACTION_RULES_XML
  );
  writeXmlFileIdempotent(
    path.join(debugXmlDir, 'network_security_config.xml'),
    DEBUG_NETWORK_SECURITY_CONFIG_XML
  );
}

/**
 * Expo Config Plugin: SoulMate Android Security Baseline (MOB-002).
 *
 * Enforces:
 * - android:allowBackup="false" + legacy fullBackupContent + Android 12+ dataExtractionRules
 * - android:usesCleartextTraffic="false" in main manifest
 * - Release network_security_config.xml (no cleartext, system CAs only)
 * - Debug-only network_security_config.xml override (loopback/emulator cleartext + user CAs)
 */
function withSoulMateAndroidSecurity(config) {
  config = withAndroidManifest(config, (modConfig) => {
    modConfig.modResults = applySoulMateSecurityManifestAttributes(modConfig.modResults);
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      writeSoulMateAndroidSecurityResources(modConfig.modRequest.platformProjectRoot);
      return modConfig;
    },
  ]);

  return config;
}

module.exports = withSoulMateAndroidSecurity;
module.exports.applySoulMateSecurityManifestAttributes = applySoulMateSecurityManifestAttributes;
module.exports.writeSoulMateAndroidSecurityResources = writeSoulMateAndroidSecurityResources;
module.exports.RELEASE_NETWORK_SECURITY_CONFIG_XML = RELEASE_NETWORK_SECURITY_CONFIG_XML;
module.exports.DEBUG_NETWORK_SECURITY_CONFIG_XML = DEBUG_NETWORK_SECURITY_CONFIG_XML;
module.exports.FULL_BACKUP_RULES_XML = FULL_BACKUP_RULES_XML;
module.exports.DATA_EXTRACTION_RULES_XML = DATA_EXTRACTION_RULES_XML;
