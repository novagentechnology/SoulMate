# SoulMate Mobile (`apps/mobile`)

> **Scope Notice (`MOB-001` – `MOB-003`):** This package contains the mobile application bootstrap (Expo SDK 58 Development Builds, authoritative development/production variants, strict TypeScript, fail-closed runtime endpoint validation), the Android native/security toolchain foundation (`expo-build-properties`, CMake `3.30.5` pin, Android backup/data-extraction exclusions, debug/release network security separation, portable low-memory Gradle scripts), and the code-quality + CI foundation (ESLint 9 flat config, Prettier, Jest + React Native Testing Library, and `.github/workflows/mobile-ci.yml`). Navigation (`MOB-004`), design tokens (`MOB-005`), and feature modules remain in subsequent PRs.

---

## 1. Exact Verified Technology Baseline

| Layer | Verified Version / Policy |
| :--- | :--- |
| **Framework** | Expo SDK `58.1.5` (**Development Builds / CNG** — **Expo Go is NOT the native baseline**) |
| **Core Runtime** | React `19.3.0` + React Native `0.88.2` (New Architecture + Hermes + Android Edge-to-Edge; zero RC/preview direct deps) |
| **Expo Modules** | `expo-build-properties@~58.0.12`, `expo-constants@~58.0.16`, `expo-dev-client@~58.0.23`, `expo-status-bar@~58.0.6` |
| **Android Native** | `compileSdk 37`, `targetSdk 36`, `minSdk 24`, `buildTools 37.0.0`, `CMake 3.30.5`, NDK `27.1.12297006` |
| **Language** | TypeScript `~6.0.3` (`@types/react@~19.3.0`, `strict: true`) |
| **Node.js / npm** | Node.js `24.18.0` LTS / npm `11.16.0` |
| **Project-Scoped Java** | Eclipse Temurin JDK `17` *(configured per-shell; never hardcode machine-specific paths in repo)* |

---

## 2. Authoritative Application Variants (`APP_VARIANT`)

Build-time variant selection is controlled exclusively by **`APP_VARIANT`** in `app.config.ts`, which validates the value and embeds it into `extra.appVariant`. At runtime, `src/core/config/env.ts` reads the authoritative variant from `Constants.expoConfig?.extra?.appVariant` and **fails closed** if missing or invalid. `EXPO_PUBLIC_APP_VARIANT` has been removed so no runtime environment variable can override production security policy.

| Variant | `APP_VARIANT` | Display Name | Slug | Android Application ID | URL Scheme | `extra.appVariant` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Development** *(default)* | `development` (or unset) | `SoulMate Dev` | `soulmate-dev` | `com.novagentechnology.soulmate.dev` | `soulmate-dev` | `development` |
| **Production** *(explicit)* | `production` | `SoulMate` | `soulmate` | `com.novagentechnology.soulmate` | `soulmate` | `production` |

*Note: Application IDs are founder-authorized local identifiers and have not been registered with Google Play, Firebase, or external services. JavaScript-level URL validation complements—and does not replace—native Android `network_security_config.xml` configured in `plugins/withSoulMateAndroidSecurity.js`.*

---

## 3. Reproducible Installation & Validation Commands

```bash
cd apps/mobile
cp .env.example .env.local                  # Optional local runtime overrides (gitignored)
npm ci --no-audit --no-fund                 # Deterministic install from committed package-lock.json
npm run quality                             # Full quality gate: lint + format:check + typecheck + test
npm run lint                                # ESLint 9 flat config (eslint-config-expo + prettier)
npm run format:check                        # Prettier formatting check
npm run typecheck                           # Strict TypeScript check (`tsc --noEmit`)
npm test                                    # Jest + RNTL unit tests AND Node security regression suite
npx expo install --check                    # Verify Expo SDK 58 dependency compatibility
npm run doctor                              # Run expo-doctor health checks
npx expo config --type public --json        # Inspect resolved variant configuration
npx expo export --platform android --output-dir <temp-dir>
```

---

## 4. Continuous Native Generation (CNG) & Android Native Generation

SoulMate uses **Expo Continuous Native Generation (CNG)**: generated `apps/mobile/android/` and `apps/mobile/ios/` directories remain **untracked/gitignored** and are regenerated deterministically from `app.config.ts`. Never manually patch generated native files as a permanent solution.

```bash
# Development variant (default)
cd apps/mobile
npx expo prebuild --platform android --clean --no-install

# Production variant (explicit)
# PowerShell: $env:APP_VARIANT="production"; npx expo prebuild --platform android --clean --no-install
```

### Android Native Security Baseline (`plugins/withSoulMateAndroidSecurity.js`)
Generated reproducibly during every CNG `prebuild` (no manual edits to `android/`):
- **Backup & Data Extraction Exclusions:** `android:allowBackup="false"`, legacy `fullBackupContent` (`@xml/soulmate_backup_rules`), and Android 12+ `dataExtractionRules` (`@xml/soulmate_data_extraction_rules`) excluding `root`, `file`, `database`, `sharedpref`, and `external` from both cloud backup and device transfer.
- **Release Network Security (`app/src/main/res/xml/network_security_config.xml`):** `cleartextTrafficPermitted="false"`, trusts `system` CAs only, zero `<debug-overrides>`, zero cleartext exceptions.
- **Debug-Only Connectivity (`app/src/debug/res/xml/network_security_config.xml`):** Overrides `src/main` strictly for Gradle `debug` builds to allow Metro/local API cleartext on loopback/emulator hosts (`localhost`, `127.0.0.1`, `10.0.2.2`, `10.0.3.2`) and `<debug-overrides>` user CAs. Never shipped in release APKs/AABs.

### Portable Low-Memory Gradle Builds & Windows Short-Path Mitigation
Do not modify global `JAVA_HOME` or hardcode local ABI restrictions in `gradle.properties`. Use the portable wrapper script (`scripts/android-build.mjs`), which defaults to `--max-workers=2`, `-Xmx2048m`, and `--no-daemon`:
```powershell
$env:SOULMATE_ANDROID_JAVA_HOME = "<TEMURIN_17_HOME>"
npm run prebuild:android
npm run android:build:arm64     # Single-ABI arm64-v8a debug APK for physical devices
npm run android:build:emulator  # Single-ABI x86_64 debug APK for x86_64 emulators
node scripts/android-build.mjs --profile=universal --task=assembleDebug  # Multi-ABI (CI/release)
```
- **Windows Path-Length Mitigation:** Android SDK's bundled Ninja `1.10.2` hits 260-char `Stat()` path limits on deep C++ native modules (reproduced on `react-native-safe-area-context` at 265 chars). `plugins/withSoulMateCmakeObjectPathMax.js` injects `-DCMAKE_OBJECT_PATH_MAX=200` reproducibly during CNG `prebuild` so CMake hashes long object paths automatically without patching SDK executables or relocating the repo. (Note: cross-drive `subst S:` fails Gradle's root relativization against `C:\` and should not be used.)

---

## 5. Runtime Environment Variables (`src/core/config/env.ts`)
- `EXPO_PUBLIC_API_BASE_URL`: Backend REST base URL (`https:` enforced in production; `http:`/`https:` in development; rejects embedded credentials, fragments, and query strings; optional during `MOB-001` bootstrap so the welcome screen renders cleanly; required via `requireBackendEndpoints()` in future backend PRs).
- `EXPO_PUBLIC_WS_URL`: Backend WebSocket URL (`wss:` enforced in production; `ws:`/`wss:` in development; rejects embedded credentials, fragments, and query strings; optional during `MOB-001` bootstrap).
- `EXPO_PUBLIC_APP_VARIANT`: **Removed** (cannot override `extra.appVariant`).

---

## 6. Mobile CI & Deferred PRs
- **Mobile CI (`.github/workflows/mobile-ci.yml`):** Least-privilege (`contents: read`) workflow with path detection (`apps/mobile/**`, `.github/workflows/mobile-ci.yml`, `contracts/**`), running clean `npm ci`, `lint`, `format:check`, `typecheck`, `npm test`, `expo install --check`, and Android Hermes export, guarded by an always-reporting `Mobile CI Gate` job (cleanly skips on backend-only PRs and propagates failures).
- **`MOB-004+`:** Safe-area & navigation (`react-native-safe-area-context`), WCAG design system (`MOB-005`), authentication/OTP, chat, contacts, groups, WebRTC, FCM, E2EE, SQLite/SQLCipher, and AI assistant.
