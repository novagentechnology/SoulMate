# SoulMate Mobile (`apps/mobile`)

> **Scope Notice (`MOB-001`):** This package contains the **initial mobile application bootstrap only** (Expo SDK 58 Development Build configuration, authoritative development/production app variants, strict TypeScript setup, fail-closed runtime endpoint validation, and a minimal accessible welcome screen). Native Android build configuration (`expo-build-properties`, CMake plugin, Android security config plugin, low-memory Gradle scripts, and the first full Android APK build) is intentionally deferred to **`MOB-002`**.

---

## 1. Exact Verified Technology Baseline

| Layer | Verified Version / Policy |
| :--- | :--- |
| **Framework** | Expo SDK `58.1.5` (**Development Builds / CNG** — **Expo Go is NOT the native baseline**) |
| **Core Runtime** | React `19.3.0` + React Native `0.88.2` (New Architecture + Hermes + Android Edge-to-Edge; zero RC/preview direct deps) |
| **Expo Modules** | `expo-constants@~58.0.16`, `expo-dev-client@~58.0.23`, `expo-status-bar@~58.0.6` |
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

*Note: Application IDs are founder-authorized local identifiers and have not been registered with Google Play, Firebase, or external services. JavaScript-level URL validation is defense-in-depth and does not replace native Android `network_security_config.xml` (deferred to `MOB-002`).*

---

## 3. Reproducible Installation & Validation Commands

```bash
cd apps/mobile
cp .env.example .env.local                  # Optional local runtime overrides (gitignored)
npm ci --no-audit --no-fund                 # Deterministic install from committed package-lock.json
npm run typecheck                           # Strict TypeScript check (`tsc --noEmit`)
npm run test:security                       # 17 security regression tests (SEC-ENV-01..SEC-ENV-17)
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

### Project-Scoped Java Configuration (Portable)
Do not modify global `JAVA_HOME`. Configure Eclipse Temurin JDK 17 per shell session when running Android Gradle tasks in `MOB-002+`:
```powershell
$env:JAVA_HOME = "<TEMURIN_17_HOME>"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
```

---

## 5. Runtime Environment Variables (`src/core/config/env.ts`)
- `EXPO_PUBLIC_API_BASE_URL`: Backend REST base URL (`https:` enforced in production; `http:`/`https:` in development; rejects embedded credentials, fragments, and query strings; optional during `MOB-001` bootstrap so the welcome screen renders cleanly; required via `requireBackendEndpoints()` in future backend PRs).
- `EXPO_PUBLIC_WS_URL`: Backend WebSocket URL (`wss:` enforced in production; `ws:`/`wss:` in development; rejects embedded credentials, fragments, and query strings; optional during `MOB-001` bootstrap).
- `EXPO_PUBLIC_APP_VARIANT`: **Removed** (cannot override `extra.appVariant`).

---

## 6. Deferred to `MOB-002` & Subsequent PRs
- **`MOB-002`:** `expo-build-properties`, CMake config plugin, Android security config plugin (`allowBackup="false"`, Android 12+ `dataExtractionRules`, release `network_security_config.xml`), low-memory local Gradle build scripts, first mandatory full Android APK build, and physical-device installation verification.
- **`MOB-003`:** ESLint, Prettier, Jest + RNTL, and GitHub Actions `mobile-ci`.
- **`MOB-004+`:** Navigation, WCAG design system, authentication/OTP, chat, contacts, groups, WebRTC, FCM, E2EE, SQLite/SQLCipher, and AI assistant.
- *Full Android APK build and on-device runtime installation are intentionally deferred to `MOB-002` and are not claimed as `MOB-001` gates.*
