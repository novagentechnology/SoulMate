import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  applyCmakeObjectPathMax,
  CMAKE_OBJECT_PATH_MAX_FLAG,
} = require('./withSoulMateCmakeObjectPathMax.js');

const SAMPLE_BUILD_GRADLE = `android {
    defaultConfig {
        applicationId 'com.novagentechnology.soulmate.dev'
        buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL", "\\"stable\\""
    }
}`;

test('SEC-BLD-01: injects CMAKE_OBJECT_PATH_MAX=200 cleanly inside defaultConfig', () => {
  const updated = applyCmakeObjectPathMax(SAMPLE_BUILD_GRADLE);
  assert.ok(updated.includes(`arguments "${CMAKE_OBJECT_PATH_MAX_FLAG}"`));
  assert.match(updated, /externalNativeBuild\s*\{\s*cmake\s*\{/);
});

test('SEC-BLD-02: injection is idempotent and does not duplicate cmake blocks', () => {
  const once = applyCmakeObjectPathMax(SAMPLE_BUILD_GRADLE);
  const twice = applyCmakeObjectPathMax(once);
  assert.equal(twice, once);
  assert.equal((twice.match(/CMAKE_OBJECT_PATH_MAX=200/g) ?? []).length, 1);
});

test('SEC-BLD-03: fails closed when build.gradle anchor is missing or empty', () => {
  assert.throws(() => applyCmakeObjectPathMax(''), /expected non-empty/);
  assert.throws(() => applyCmakeObjectPathMax('android { }'), /could not locate/);
});
