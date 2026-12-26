# SoulMate Mobile (`apps/mobile`)

> **Scope Notice (`MOB-001`):** This package currently contains the **initial mobile application bootstrap only** (Expo Development Build configuration, strict TypeScript setup, typed non-secret environment boundary, and a minimal accessible welcome screen). Authentication, messaging, E2EE, WebRTC calling, SQLite persistence, and backend integration are implemented in subsequent planned PRs (`MOB-002`–`MOB-052`).

---

## 1. Technology Baseline

| Layer | Version / Policy |
| :--- | :--- |
| **Framework** | Expo SDK `58.1.5` (**Development Builds / CNG** — **Expo Go is NOT supported** as the native baseline) |
| **Runtime** | React Native `0.88.2` (New Architecture + Hermes + Android Edge-to-Edge) |
| **Language** | TypeScript (`strict: true`) |
| **Android SDK** | `compileSdk 37`, `targetSdk 36`, `minSdk 24`, Build Tools `37.0.0`, NDK `27.1.12297006`, CMake `3.30.5` |
| **Gradle / AGP / Kotlin** | Gradle `9.4.1` (Wrapper), AGP `9.2.1`, Kotlin `2.2.10` (`ExpoRootProject` default; JDK 17 minimum runtime) |
| **Provisional Android Package ID** | `com.novagentechnology.soulmate` *(provisional pending co-founder confirmation)* |

---

## 2. Required Local Tools

- **Node.js `24.x` LTS** (verified `24.18.0`) & **npm `11.x`**
- **Project-scoped Eclipse Temurin JDK `17`** (do not overwrite global `JAVA_HOME` if unrelated projects depend on it)
- **Android SDK** (`ANDROID_HOME`) with Platform `android-37.0`, Build Tools `37.0.0`, NDK `27.1.12297006`, CMake `3.30.5` (+ Ninja), and `platform-tools` (`adb`)

### Project-Scoped Java Configuration (No Hardcoded Machine Paths)
Set `JAVA_HOME` strictly in the local shell session before running Gradle/Android builds:
```powershell
# Windows PowerShell (replace <TEMURIN_17_HOME> with your local Eclipse Temurin 17 directory)
$env:JAVA_HOME = "<TEMURIN_17_HOME>"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
```

---

## 3. Installation & Validation Commands

```bash
cd apps/mobile
cp .env.example .env.local   # Optional local overrides (gitignored)
npm ci                       # Or `npm install` on first setup
npm run typecheck            # Strict TypeScript check (`tsc --noEmit`)
npx expo install --check     # Verify Expo SDK 58 dependency alignment
npm run doctor               # Run expo-doctor project health checks
```

---

## 4. Continuous Native Generation (CNG) & Android Build Instructions

SoulMate uses **Expo Continuous Native Generation (CNG)**: generated `apps/mobile/android/` and `apps/mobile/ios/` directories are gitignored and regenerated deterministically from `app.config.ts` and config plugins via `npx expo prebuild`. Never commit manual edits inside generated `android/` folders.

### Generate Native Android Project
```bash
cd apps/mobile
npx expo prebuild --platform android --clean --no-install
```

### Memory-Safe Local Android Debug Builds (16 GB RAM Workstations)
Restrict the ABI **only** on local developer CLI invocations (never globally restrict production release ABIs):

- **Physical Android Device (`arm64-v8a` — Recommended):**
  ```powershell
  cd apps/mobile/android
  .\gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2 --no-daemon -Dorg.gradle.jvmargs="-Xmx1536m -XX:MaxMetaspaceSize=512m"
  ```
- **Local `x86_64` Android Emulator (when available RAM permits):**
  ```powershell
  cd apps/mobile/android
  .\gradlew.bat assembleDebug -PreactNativeArchitectures=x86_64 --max-workers=2 --no-daemon -Dorg.gradle.jvmargs="-Xmx1536m -XX:MaxMetaspaceSize=512m"
  ```
- **Start Metro Dev Client Server:**
  ```bash
  cd apps/mobile
  npm start
  ```

---

## 5. Known Limitations (MOB-001)
- Bootstrap foundation only — no navigation tabs, authentication, messaging, E2EE, WebRTC, SQLite, or backend integration yet.
- Android security config plugin (`allowBackup="false"`, release `network_security_config.xml`) and ESLint/Jest/Mobile CI are scheduled in `MOB-002` and `MOB-003`.
- **Windows Path Length Note (Android SDK Ninja `1.10.2`):** Android SDK's bundled `ninja.exe` (`1.10.2`) enforces a 260-character path limit in `Stat()` even when Windows `LongPathsEnabled=1`. When native C++ codegen libraries with long paths (such as `react-native-safe-area-context` in `MOB-004`) are added, clone/build from a short Windows root path (e.g., `C:\src\SoulMate`) or use Ninja `>= 1.11`.
- Brand identity and tagline (*"Beyond Messages."*) remain candidate proposals pending founder sign-off.
