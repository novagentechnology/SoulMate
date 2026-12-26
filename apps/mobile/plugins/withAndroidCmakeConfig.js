const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Reproducible CNG config plugin for Android CMake:
 * 1. Pins CMake 3.30.5 (aligned with React Native 0.88.2 ReactAndroid/build.gradle.kts).
 * 2. Sets -DCMAKE_OBJECT_PATH_MAX=128 so Windows Ninja builds never exceed the 260-char
 *    MAX_PATH limit when compiling React Native New Architecture codegen targets.
 */
module.exports = function withAndroidCmakeConfig(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      contents = contents.replace(
        '        buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL"',
        `        externalNativeBuild {\n            cmake {\n                arguments "-DCMAKE_OBJECT_PATH_MAX=128"\n            }\n        }\n\n        buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL"`
      );
    }

    if (!contents.includes('version "3.30.5"')) {
      contents = contents.replace(
        "    namespace 'com.novagentechnology.soulmate'",
        `    externalNativeBuild {\n        cmake {\n            version "3.30.5"\n        }\n    }\n\n    namespace 'com.novagentechnology.soulmate'`
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
};
