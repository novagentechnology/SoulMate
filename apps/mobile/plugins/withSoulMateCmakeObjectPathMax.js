'use strict';

const { withAppBuildGradle } = require('expo/config-plugins');

const CMAKE_OBJECT_PATH_MAX_FLAG = '-DCMAKE_OBJECT_PATH_MAX=200';
const ANCHOR_PATTERN = /(buildConfigField\s+"String",\s+"REACT_NATIVE_RELEASE_LEVEL",[^\r\n]*)/;
const SNIPPET = [
  '        externalNativeBuild {',
  '            cmake {',
  `                arguments "${CMAKE_OBJECT_PATH_MAX_FLAG}"`,
  '            }',
  '        }',
].join('\n');

/**
 * Idempotently injects `-DCMAKE_OBJECT_PATH_MAX=200` into `android/app/build.gradle`
 * inside `defaultConfig` so CMake hashes long autolinked object paths (preventing
 * Windows Ninja 1.10.2 260-char Stat() failures such as react-native-safe-area-context).
 *
 * Fails closed if the expected `defaultConfig` anchor is missing so silent drift is caught.
 */
function applyCmakeObjectPathMax(contents) {
  if (typeof contents !== 'string' || contents.trim() === '') {
    throw new Error('SoulMate CMake path plugin expected non-empty android/app/build.gradle.');
  }
  if (contents.includes(CMAKE_OBJECT_PATH_MAX_FLAG)) {
    return contents;
  }
  if (!ANCHOR_PATTERN.test(contents)) {
    throw new Error(
      'SoulMate CMake path plugin could not locate the REACT_NATIVE_RELEASE_LEVEL anchor in android/app/build.gradle.'
    );
  }
  return contents.replace(ANCHOR_PATTERN, `$1\n${SNIPPET}`);
}

/**
 * Expo Config Plugin: SoulMate Windows Ninja / CMake Object Path Mitigation (MOB-004).
 */
function withSoulMateCmakeObjectPathMax(config) {
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = applyCmakeObjectPathMax(modConfig.modResults.contents);
    return modConfig;
  });
}

module.exports = withSoulMateCmakeObjectPathMax;
module.exports.applyCmakeObjectPathMax = applyCmakeObjectPathMax;
module.exports.CMAKE_OBJECT_PATH_MAX_FLAG = CMAKE_OBJECT_PATH_MAX_FLAG;
