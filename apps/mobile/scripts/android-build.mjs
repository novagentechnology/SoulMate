#!/usr/bin/env node
/**
 * SoulMate Mobile — Portable Low-Memory Android Gradle Build Wrapper (MOB-002).
 *
 * Designed for 16 GB developer workstations without hardcoding machine-specific
 * JDK, SDK, or workspace paths in repository files.
 *
 * Usage:
 *   node scripts/android-build.mjs [--profile=device|emulator|universal] [--task=assembleDebug] [--dry-run]
 *
 * Environment overrides (optional, developer-local):
 *   SOULMATE_ANDROID_JAVA_HOME  Process-local JDK 17 home (avoids mutating global JAVA_HOME)
 *   SOULMATE_GRADLE_MAX_WORKERS Override Gradle --max-workers (default: 2)
 *   SOULMATE_GRADLE_HEAP_MB     Override Gradle JVM -Xmx in MB (default: 2048)
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mobileRoot = path.resolve(__dirname, '..');
const androidDir = path.join(mobileRoot, 'android');

const PROFILE_ARCHS = {
  device: 'arm64-v8a',
  emulator: 'x86_64',
  universal: null, // Uses Gradle default multi-ABI set for CI / release builds
};

const ALLOWED_TASK_PATTERN = /^[A-Za-z0-9:_-]+$/;

function parseArgs(argv) {
  const options = {
    profile: 'device',
    task: 'assembleDebug',
    dryRun: false,
    daemon: false,
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--daemon') {
      options.daemon = true;
    } else if (arg.startsWith('--profile=')) {
      options.profile = arg.slice('--profile='.length).trim();
    } else if (arg.startsWith('--task=')) {
      options.task = arg.slice('--task='.length).trim();
    } else {
      throw new Error(`Unsupported argument "${arg}".`);
    }
  }

  if (!Object.prototype.hasOwnProperty.call(PROFILE_ARCHS, options.profile)) {
    throw new Error(
      `Invalid --profile="${options.profile}". Allowed values: ${Object.keys(PROFILE_ARCHS).join(', ')}.`
    );
  }
  if (!ALLOWED_TASK_PATTERN.test(options.task)) {
    throw new Error(`Invalid --task="${options.task}".`);
  }
  return options;
}

function buildGradleInvocation(options, env) {
  const isWindows = process.platform === 'win32';
  const gradlew = isWindows
    ? path.join(androidDir, 'gradlew.bat')
    : path.join(androidDir, 'gradlew');

  const maxWorkers = env.SOULMATE_GRADLE_MAX_WORKERS || '2';
  const heapMb = env.SOULMATE_GRADLE_HEAP_MB || '2048';
  const arch = PROFILE_ARCHS[options.profile];

  const args = [
    options.task,
    `--max-workers=${maxWorkers}`,
    `-Dorg.gradle.jvmargs=-Xmx${heapMb}m -XX:MaxMetaspaceSize=512m`,
  ];

  if (!options.daemon) {
    args.push('--no-daemon');
  }
  if (arch) {
    args.push(`-PreactNativeArchitectures=${arch}`);
  }

  const nextEnv = { ...env };
  if (env.SOULMATE_ANDROID_JAVA_HOME) {
    nextEnv.JAVA_HOME = env.SOULMATE_ANDROID_JAVA_HOME;
    const javaBin = path.join(env.SOULMATE_ANDROID_JAVA_HOME, 'bin');
    nextEnv.PATH = `${javaBin}${path.delimiter}${env.PATH || ''}`;
  }

  return { gradlew, args, env: nextEnv, isWindows };
}

function warnIfLongWindowsPath(targetDir) {
  if (process.platform === 'win32' && targetDir.length > 90) {
    console.warn(
      `[SoulMate] Warning: Android build path length (${targetDir.length} chars) may approach Windows Ninja 1.10.2 260-char path limits for deep C++ modules. Ensure withSoulMateCmakeObjectPathMax.js is enabled (sets -DCMAKE_OBJECT_PATH_MAX=200) or use a short same-drive directory (avoid cross-drive subst).`
    );
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const invocation = buildGradleInvocation(options, process.env);

  warnIfLongWindowsPath(androidDir);

  if (options.dryRun) {
    console.log(
      JSON.stringify(
        {
          cwd: androidDir,
          gradlew: invocation.gradlew,
          args: invocation.args,
          javaHome: invocation.env.JAVA_HOME || null,
          profile: options.profile,
          task: options.task,
        },
        null,
        2
      )
    );
    return;
  }

  if (!fs.existsSync(invocation.gradlew)) {
    console.error(
      `[SoulMate] Gradle wrapper not found at ${invocation.gradlew}. Run "npm run prebuild:android" first.`
    );
    process.exit(1);
  }

  const result = invocation.isWindows
    ? spawnSync(
        'cmd.exe',
        [
          '/d',
          '/s',
          '/c',
          `"${`"${invocation.gradlew}" ${invocation.args
            .map((a) => (a.includes(' ') ? `"${a}"` : a))
            .join(' ')}`}"`,
        ],
        {
          cwd: androidDir,
          env: invocation.env,
          stdio: 'inherit',
          windowsVerbatimArguments: true,
        }
      )
    : spawnSync(invocation.gradlew, invocation.args, {
        cwd: androidDir,
        env: invocation.env,
        stdio: 'inherit',
      });

  if (result.error) {
    console.error(`[SoulMate] Failed to execute Gradle: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

main();
